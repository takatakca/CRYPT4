import { workspaceRoute } from "./workspace.js";
import { commerceRoute, negotiateLocale } from "./commerce.js";
import { opsRetentionAuth, purgeExpired } from "./retention.js";

const notice = "2026-12-04";
const maxBody = 4096;
const requestKeyFormat = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const headers = {
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; script-src 'self'; connect-src 'self'; form-action 'self'; frame-ancestors 'self'; base-uri 'none'",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "Cache-Control": "no-store",
};

function json(status, payload, extra = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...headers, "Content-Type": "application/json; charset=utf-8", ...extra },
  });
}

async function readBody(request) {
  if (!request.body || Number(request.headers.get("content-length")) > maxBody) {
    return null;
  }
  const reader = request.body.getReader();
  const buffer = new Uint8Array(maxBody);
  let length = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (length + value.byteLength > maxBody) {
        await reader.cancel();
        return null;
      }
      buffer.set(value, length);
      length += value.byteLength;
    }
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(buffer.subarray(0, length)));
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

function normalize(input) {
  if (input === null || typeof input !== "object" || Array.isArray(input)) return null;
  if (!["demo", "partner"].includes(input.kind) || !["fr", "en"].includes(input.locale)) return null;
  if (input.accepted !== true || input.notice !== notice) return null;
  if (typeof input.organization !== "string" || typeof input.email !== "string") return null;
  const organization = input.organization.trim();
  const email = input.email.trim();
  if (organization.length < 2 || organization.length > 120 || /[\p{Cc}\p{Cf}]/u.test(organization)) return null;
  if (email.length > 254 || !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email)) return null;
  return { kind: input.kind, locale: input.locale, organization, email, notice };
}

async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

// Client address: Cloudflare sets CF-Connecting-IP for the Worker; the Node
// adapter (scripts/http.mjs) removes client-supplied copies of both headers and
// sets X-CRYPT4-Client-IP itself.
function clientAddress(request) {
  return request.headers.get("cf-connecting-ip") ?? request.headers.get("x-crypt4-client-ip") ?? "unknown";
}

function limitSetting(value, fallback, max) {
  const number = Number(value);
  return Number.isInteger(number) && number >= 1 && number <= max ? number : fallback;
}

// Counts distinct new idempotency keys per hashed client address in a sliding
// window. Returns false when allowed, the Retry-After seconds when limited, or
// null when the limiter storage is unavailable (the request is then refused).
async function rateLimited(request, env, key) {
  const limit = limitSetting(env.INTAKE_RATE_MAX, 5, 1000);
  const windowSeconds = limitSetting(env.INTAKE_RATE_WINDOW_SECONDS, 600, 86400);
  const now = Date.now();
  const since = now - windowSeconds * 1000;
  try {
    const client = await sha256Hex("crypt4-intake-rate:" + clientAddress(request));
    await env.DB.prepare("DELETE FROM intake_attempts WHERE created_at <= ?").bind(since).run();
    await env.DB.prepare(
      "INSERT INTO intake_attempts (client_hash, request_key, created_at) VALUES (?, ?, ?) ON CONFLICT(client_hash, request_key) DO NOTHING"
    ).bind(client, key, now).run();
    const row = await env.DB.prepare(
      "SELECT COUNT(*) AS attempts FROM intake_attempts WHERE client_hash = ? AND created_at > ?"
    ).bind(client, since).first();
    return Number(row.attempts) > limit ? windowSeconds : false;
  } catch {
    return null;
  }
}

async function submit(request, env) {
  if (env.INTAKE_ENABLED === "false" || !env.DB) return json(503, { error: "intake_unavailable" });
  if (request.headers.get("origin") !== new URL(request.url).origin) return json(403, { error: "origin" });
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return json(415, { error: "content_type" });
  }
  const requestKey = request.headers.get("idempotency-key");
  if (!requestKey || !requestKeyFormat.test(requestKey)) return json(400, { error: "idempotency_key" });
  const key = requestKey.toLowerCase();
  const input = normalize(await readBody(request));
  if (!input) return json(400, { error: "invalid_request" });

  const fingerprint = await sha256Hex(JSON.stringify(input));
  // An accepted request can always be retried, even after the client hit the limit.
  const existing = await env.DB.prepare("SELECT id, fingerprint FROM intake WHERE request_key = ?").bind(key).first();
  if (existing) {
    return existing.fingerprint === fingerprint
      ? json(200, { receipt: existing.id })
      : json(409, { error: "idempotency_conflict" });
  }
  const limited = await rateLimited(request, env, key);
  if (limited === null) return json(503, { error: "storage_unavailable" });
  if (limited) return json(429, { error: "rate_limited" }, { "Retry-After": String(limited) });
  const receipt = crypto.randomUUID();
  await env.DB.prepare(
    "INSERT INTO intake (id, request_key, fingerprint, kind, organization, email, locale, notice_version, created_at) " +
    "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(request_key) DO NOTHING"
  ).bind(receipt, key, fingerprint, input.kind, input.organization, input.email, input.locale, notice, Date.now()).run();
  const saved = await env.DB.prepare("SELECT id, fingerprint FROM intake WHERE request_key = ?").bind(key).first();
  if (!saved) return json(503, { error: "storage_unavailable" });
  if (saved.fingerprint !== fingerprint) return json(409, { error: "idempotency_conflict" });
  return json(saved.id === receipt ? 202 : 200, { receipt: saved.id });
}

const copy = {
  fr: {
    lang: "English", alt: "/en/secure/", nav: "Espace CRYPT4", workspace: "/espace/", action: "Essayer le formulaire",
    headline: "Communiquez en privé.", emphasis: "Gardez le contrôle.",
    desc: "CRYPT4 est le projet de communications privées de MIMT pour les équipes qui veulent gérer leurs accès et leurs appareils.",
    label: "Aperçu privé", map: "Le premier pilote",
    features: [
      ["Conversations privées", "Messagerie de groupe et partage de fichiers chiffrés prévus pour la bêta Android."],
      ["Accès sur invitation", "Le pilote prévoit une validation des membres et des nouveaux appareils par équipe."],
      ["Gestion des appareils", "L’administration des appareils et le soutien des partenaires sont prévus après le pilote."],
    ],
    form: "Demande de démonstration ou de partenariat",
    guidance: "Parlez-nous de votre équipe et nous vous recontactons. Voir aussi nos offres et la consultation.",
    company: "Organisation", email: "Courriel", demo: "Démonstration", partner: "Partenariat", type: "Type de demande",
    consent: "J’autorise l’enregistrement de ces renseignements pour traiter ma demande, conformément à la politique de confidentialité.",
    send: "Envoyer la demande", busy: "Envoi…", success: "Référence de la demande",
    error: "La demande a échoué. Vous pouvez réessayer.", status: "Communications chiffrées et sécurité gérée pour les entreprises",
    service: "Un projet MIMT · GROUPE TAKATAK", pilot: "Pilote Android", access: "Sur invitation", roadmap: "Fonctions prévues",
  },
  en: {
    lang: "Français", alt: "/securise/", nav: "Workspace", workspace: "/en/workspace/", action: "Try the form",
    headline: "Communicate privately.", emphasis: "Stay in control.",
    desc: "CRYPT4 is MIMT’s private communications project for teams that want to manage their access and devices.",
    label: "Private preview", map: "The first pilot",
    features: [
      ["Private conversations", "Encrypted group messaging and file sharing are planned for the Android beta."],
      ["Invite-only access", "The pilot plans to require teams to approve members and new devices."],
      ["Device management", "Managed devices and partner support are planned after the pilot."],
    ],
    form: "Demo or partnership request",
    guidance: "Tell us about your team and we'll follow up. See also our plans and the consultation.",
    company: "Organization", email: "Email", demo: "Demo", partner: "Partnership", type: "Request type",
    consent: "I agree to store this information to handle my request, per the privacy policy.",
    send: "Send request", busy: "Sending…", success: "Request reference",
    error: "Your request failed. You can try again.", status: "Encrypted communications and managed security for enterprises",
    service: "A MIMT project · GROUPE TAKATAK", pilot: "Android pilot", access: "Invite only", roadmap: "Planned features",
  },
  es: {
    lang: "Français", alt: "/securise/", nav: "Espacio", workspace: "/en/workspace/", action: "Ver los planes",
    headline: "Comuníquese en privado.", emphasis: "Mantenga el control.",
    desc: "CRYPT4 es el producto de comunicaciones cifradas y seguridad gestionada de MIMT para equipos, vendido abiertamente y solo para fines lícitos.",
    label: "Producto de empresa", map: "Capacidades principales",
    features: [
      ["Conversaciones privadas", "Mensajería de grupo y archivos cifrados para equipos."],
      ["Acceso por organización", "Acceso TAKATAK (TAK Auth) con aislamiento por organización."],
      ["Dispositivos de empresa", "Perfil de trabajo con PIN, borrado remoto por pérdida o robo, cortafuegos."],
    ],
    form: "Solicitud de demostración o asociación",
    guidance: "Cuéntenos sobre su equipo y le responderemos.",
    company: "Organización", email: "Correo", demo: "Demostración", partner: "Asociación", type: "Tipo de solicitud",
    consent: "Acepto que se conserve esta información para tramitar mi solicitud, según la política de privacidad.",
    send: "Enviar la solicitud", busy: "Enviando…", success: "Referencia de la solicitud",
    error: "No se pudo enviar. Puede reintentar.", status: "Comunicaciones cifradas y seguridad gestionada para empresas",
    service: "Un proyecto MIMT · GROUPE TAKATAK", pilot: "Empresa", access: "Por organización", roadmap: "Servicios cibernéticos",
  },
};

const css = `
:root{color-scheme:dark;--ink:#eef6ff;--text:#a9c1d9;--bg:#06111f;--panel:#0b1d32;--line:#233d59;--blue:#84c7ff;--action:#8dccff}
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 system-ui,sans-serif}
a{color:inherit}a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible{outline:3px solid #a4d9ff;outline-offset:4px}
.wrap{width:min(1140px,calc(100% - 40px));margin:auto}header{border-bottom:1px solid var(--line)}
nav{min-height:75px;display:flex;align-items:center;justify-content:space-between;gap:18px}nav>div{display:flex;align-items:center;gap:28px}
.brand{display:flex;align-items:center;gap:10px;text-decoration:none;font-weight:850;letter-spacing:.07em}.mark{color:var(--blue);font-size:27px}.locale{padding:7px 11px;border:1px solid var(--line);border-radius:8px;text-decoration:none}
.hero{display:grid;grid-template-columns:1.15fr .85fr;align-items:center;gap:45px;padding:100px 0 86px}.eyebrow{color:var(--blue);font-weight:650}
h1{font-size:clamp(2.5rem,6vw,5rem);letter-spacing:-.065em;line-height:.99;margin:14px 0 22px}h1 span{display:block;color:var(--blue);margin-top:.12em}
.hero p,.card p,.intake p{color:var(--text)}.hero p{font-size:1.1rem;max-width:35rem;margin:0 0 25px}
.button{display:inline-flex;background:var(--action);color:#08192c;border:0;border-radius:9px;padding:12px 17px;font:inherit;font-weight:740;text-decoration:none;cursor:pointer}
.button:disabled{opacity:.6;cursor:wait}.art{min-height:295px;border:1px solid var(--line);border-radius:24px;display:grid;place-items:center;background:radial-gradient(ellipse at 52% 34%,#1a3b62,#0b1a2b 72%);overflow:hidden}
.panel{width:min(265px,83%);padding:25px;border:1px solid #446b92;border-radius:20px;background:#0b1c32;box-shadow:0 23px 45px #02091488}
.panel-title{font-size:1.4rem;font-weight:770}.panel-row{border-top:1px solid #305273;margin-top:12px;padding-top:12px;color:var(--text)}.panel-icon{font-size:2.1rem;color:var(--blue);line-height:1}
.section{padding:35px 0 45px;border-top:1px solid var(--line)}h2{font-size:clamp(1.7rem,3vw,2.5rem);line-height:1.15;margin:0 0 24px;letter-spacing:-.035em}
.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:15px}.card{padding:21px;background:#0a192a;border:1px solid var(--line);border-radius:15px}.card h3{margin:0 0 6px;font-size:1.12rem}.card p{margin:0}
.intake{display:grid;grid-template-columns:.85fr 1.15fr;gap:48px;padding:48px 0}.intake h2{margin-bottom:12px}.intake p{margin:0}
form{display:grid;gap:13px}.fields{display:grid;grid-template-columns:1fr 1fr;gap:12px}label{display:grid;gap:6px;font-weight:600}.consent{display:flex;align-items:start;gap:9px;font-weight:400}.consent input{margin:6px 0 0}
input:not([type=checkbox]),select{width:100%;min-width:0;background:var(--panel);color:var(--ink);border:1px solid #456482;border-radius:8px;padding:10px;font:inherit}form button{justify-self:start}
output{overflow-wrap:anywhere}.footer{padding:22px 0;border-top:1px solid var(--line);color:var(--text);display:flex;justify-content:space-between;gap:15px;flex-wrap:wrap}
@media(max-width:760px){.hero,.intake{grid-template-columns:1fr;gap:24px}.hero{padding:55px 0}.cards{grid-template-columns:1fr}.art{min-height:250px}nav>div{gap:10px}nav>div>a{font-size:.85rem}}
@media(max-width:400px){.fields{grid-template-columns:1fr}}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
`;

function render(locale) {
  const c = copy[locale];
  const home = { fr: "/securise/", en: "/en/secure/", es: "/es/seguro/" };
  const securityPath = { fr: "/securise/securite/", en: "/en/secure/security/", es: "/en/secure/security/" };
  const securityLabel = { fr: "Sécurité", en: "Security", es: "Seguridad" };
  const offersPath = { fr: "/securise/offres/", en: "/en/secure/plans/", es: "/es/seguro/planes/" };
  const offersLabel = { fr: "Offres", en: "Plans", es: "Planes" };
  const consultPath = { fr: "/securise/consultation/", en: "/en/secure/consultation/", es: "/es/seguro/consulta/" };
  const consultLabel = { fr: "Consultation", en: "Consultation", es: "Consulta" };
  const privacyPath = { fr: "/securise/confidentialite/", en: "/en/secure/privacy/", es: "/es/seguro/privacidad/" };
  const privacyLabel = { fr: "Confidentialité", en: "Privacy", es: "Privacidad" };
  const switcher = ["fr", "en", "es"].map((code) =>
    `<a class="locale" href="${home[code]}"${code === locale ? ' aria-current="true"' : ""}>${code.toUpperCase()}</a>`).join("");
  return `<!doctype html>
<html lang="${locale}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>CRYPT4 · MIMT</title><style>${css}</style>
<script type="module" src="/intake.js"></script>
</head>
<body>
<header><nav class="wrap"><a class="brand" href="${home[locale]}"><span class="mark" aria-hidden="true">◈</span> MIMT / CRYPT4</a><div><a href="${offersPath[locale]}">${offersLabel[locale]}</a><a href="${consultPath[locale]}">${consultLabel[locale]}</a><a href="${c.workspace}">${c.nav}</a><a href="${securityPath[locale]}">${securityLabel[locale]}</a><a href="${privacyPath[locale]}">${privacyLabel[locale]}</a>${switcher}</div></nav></header>
<main class="wrap">
<section class="hero">
<div><div class="eyebrow">${c.label}</div><h1>${c.headline}<span>${c.emphasis}</span></h1><p>${c.desc}</p><a class="button" href="#demande">${c.action}</a></div>
<div class="art"><div class="panel"><div class="panel-icon" aria-hidden="true">◈</div><div class="panel-title">${c.pilot}</div><div class="panel-row">${c.access}</div><div class="panel-row">${c.roadmap}</div></div></div>
</section>
<section class="section" id="pilote"><h2>${c.map}</h2><div class="cards">${c.features.map(([title, description]) => `<article class="card"><h3>${title}</h3><p>${description}</p></article>`).join("")}</div></section>
<section class="section intake" id="demande">
<div><h2>${c.form}</h2><p id="guidance">${c.guidance}</p></div>
<form method="post" action="/v1/public/demo-requests" aria-describedby="guidance" data-notice="${notice}" data-busy="${c.busy}" data-success="${c.success}" data-error="${c.error}">
<div class="fields"><label>${c.company}<input name="organization" minlength="2" maxlength="120" required></label><label>${c.email}<input type="email" name="email" maxlength="254" required></label></div>
<label>${c.type}<select name="kind"><option value="demo">${c.demo}</option><option value="partner">${c.partner}</option></select></label>
<label class="consent"><input type="checkbox" name="accepted" required> ${c.consent}</label>
<button class="button" type="submit">${c.send}</button><output aria-live="polite"></output>
</form>
</section>
</main>
<footer class="wrap footer"><span>${c.service}</span><span>${c.status}</span></footer>
</body></html>`;
}

const browserScript = `
const form = document.querySelector("form");
const output = form.querySelector("output");
const button = form.querySelector("button");
let attempt;
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (button.disabled) return;
  const input = new FormData(form);
  const payload = JSON.stringify({
    organization: input.get("organization"), email: input.get("email"),
    kind: input.get("kind"), locale: document.documentElement.lang,
    accepted: input.has("accepted"), notice: form.dataset.notice,
  });
  if (attempt?.payload !== payload) attempt = { payload, key: crypto.randomUUID() };
  button.disabled = true;
  output.textContent = form.dataset.busy;
  try {
    const response = await fetch(form.action, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": attempt.key },
      body: payload,
    });
    if (!response.ok) throw new Error();
    const { receipt } = await response.json();
    output.textContent = form.dataset.success + " " + receipt;
    form.reset();
    attempt = undefined;
  } catch {
    output.textContent = form.dataset.error;
  } finally {
    button.disabled = false;
  }
});
`;


const securityCopy = {
  fr: {
    title: "Centre de transparence sécurité · CRYPT4",
    heading: "La sécurité, sans promesses floues.",
    intro: "Voyez ce qui est réellement livré dans le portail CRYPT4 et ce qui doit encore être validé avant d'être présenté comme une protection disponible.",
    implemented: "Fonctions présentes dans le code",
    items: [
      ["Connexion OIDC avec PKCE S256", "Le portail prend en charge le flux Authorization Code avec PKCE S256, la validation de l'émetteur et de l'audience, et des cookies de session sécurisés. La connexion réelle dépend de l'enregistrement TAKATAK de production."],
      ["Gestion des sessions du portail", "Le membre peut consulter le nombre de sessions actives et fermer les autres sessions CRYPT4 tout en conservant la session courante."],
      ["Autorisations par organisation", "Les rôles CRYPT4 sont accordés au couple émetteur/sujet vérifié. L'identité seule ne donne pas accès à une organisation."],
      ["Persistance PostgreSQL en production", "Le runtime de production exige DATABASE_URL et refuse le repli sur SQLite. Le service et sa base de production doivent encore être raccordés et vérifiés dans Coolify."]
    ],
    pending: "Fonctions non déclarées comme disponibles",
    pendingText: "La messagerie chiffrée multi-appareils, les appels audio/vidéo, le coffre-fort, la récupération de clés, l'inscription Android gérée et les notifications d'urgence ne sont pas annoncés comme fonctions de production tant que leur implémentation et leur vérification indépendante ne sont pas terminées.",
    warning: "Aucune certification ou audit indépendant n'est revendiqué. Un chiffrement de bout en bout doit être validé sur les clients, les pièces jointes, les notifications, les sauvegardes et les changements de membres avant toute promesse commerciale.",
    home: "Accueil CRYPT4", workspace: "Espace CRYPT4", language: "English"
  },
  en: {
    title: "Security transparency center · CRYPT4",
    heading: "Security, without vague promises.",
    intro: "See what is actually implemented in the CRYPT4 workspace and what still needs validation before it can be presented as an available protection.",
    implemented: "Capabilities present in the code",
    items: [
      ["OIDC sign-in with PKCE S256", "The workspace supports Authorization Code with PKCE S256, issuer and audience validation, and secure session cookies. Real sign-in still depends on the production TAKATAK client registration."],
      ["Workspace session controls", "Members can view the number of active sessions and close other CRYPT4 sessions while keeping the current session active."],
      ["Organization-scoped authorization", "CRYPT4 roles are granted to the verified issuer/subject pair. Identity alone does not grant access to an organization."],
      ["PostgreSQL production persistence", "The production runtime requires DATABASE_URL and refuses to fall back to SQLite. The production service and database still need to be connected and verified in Coolify."]
    ],
    pending: "Capabilities not represented as available",
    pendingText: "Multi-device encrypted messaging, audio/video calls, a secure vault, key recovery, managed Android enrollment, and emergency notifications are not advertised as production features until implementation and independent verification are complete.",
    warning: "No independent certification or audit is claimed. End-to-end encryption must be validated across clients, attachments, notifications, backups, and membership changes before any commercial security promise.",
    home: "CRYPT4 home", workspace: "CRYPT4 workspace", language: "Français"
  }
};

function renderSecurity(locale) {
  const c = securityCopy[locale];
  const other = locale === "fr" ? "/en/secure/security/" : "/securise/securite/";
  const workspace = locale === "fr" ? "/espace/" : "/en/workspace/";
  const cards = c.items.map(([title, description]) =>
    '<article class="card"><h3>' + title + '</h3><p>' + description + '</p></article>'
  ).join("");
  return '<!doctype html><html lang="' + locale + '"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<meta name="robots" content="noindex,nofollow"><title>' + c.title + '</title><style>' + css +
    '</style></head><body><header><nav class="wrap"><a class="brand" href="' +
    (locale === "fr" ? "/securise/" : "/en/secure/") + '">◈ MIMT / CRYPT4</a><div><a href="' +
    workspace + '">' + c.workspace + '</a><a class="locale" href="' + other + '">' +
    c.language + '</a></div></nav></header><main class="wrap"><section class="hero"><div>' +
    '<div class="eyebrow">CRYPT4 · ' + (locale === "fr" ? "TRANSPARENCE" : "TRANSPARENCY") +
    '</div><h1>' + c.heading + '</h1><p>' + c.intro + '</p></div></section>' +
    '<section class="section"><h2>' + c.implemented + '</h2><div class="cards">' + cards +
    '</div></section><section class="section"><h2>' + c.pending + '</h2><p>' +
    c.pendingText + '</p><p role="note">' + c.warning + '</p></section></main>' +
    '<footer class="wrap footer"><a href="' + (locale === "fr" ? "/securise/" : "/en/secure/") +
    '">' + c.home + '</a><span>— MIMT / CRYPT4</span></footer></body></html>';
}

async function route(request, env) {
  const { pathname } = new URL(request.url);
  const method = request.method;
  const workspace = await workspaceRoute(request, env, json, headers);
  if (workspace) return workspace;
  const commerce = await commerceRoute(request, env, json, headers);
  if (commerce) return commerce;
  if (["/securise/securite/", "/securise/securite", "/en/secure/security/", "/en/secure/security"].includes(pathname)) {
    if (!["GET", "HEAD"].includes(method)) return json(405, { error: "method" }, { Allow: "GET, HEAD" });
    return new Response(renderSecurity(pathname.startsWith("/en/") ? "en" : "fr"), {
      headers: { ...headers, "Content-Type": "text/html; charset=utf-8" },
    });
  }
  if (pathname === "/v1/public/demo-requests") {
    if (method !== "POST") return json(405, { error: "method" }, { Allow: "POST" });
    return submit(request, env);
  }
  if (pathname === "/v1/ops/retention") {
    // Unattended Law 25 retention trigger for a scheduled job (e.g. Coolify cron).
    // Guarded by a service token; disabled (404) unless CRYPT4_OPS_TOKEN is set.
    // purgeExpired itself no-ops unless CRYPT4_RETENTION_DAYS is configured.
    if (method !== "POST") return json(405, { error: "method" }, { Allow: "POST" });
    const auth = opsRetentionAuth(env, request.headers.get("authorization"));
    if (auth === "off") return json(404, { error: "not_found" });
    if (auth !== "ok") return json(401, { error: "unauthorized" });
    return json(200, await purgeExpired(env));
  }
  if (!["GET", "HEAD"].includes(method)) return json(405, { error: "method" }, { Allow: "GET, HEAD" });
  if (pathname === "/healthz") return json(200, { ok: true, service: "crypt4" });
  if (pathname === "/readyz") {
    if (!env.DB) return json(503, { ok: false });
    // Touch every table the deployed schema must have, so a green /readyz proves
    // all migrations applied (0002: contact_requests, privacy_requests;
    // 0003: intake_attempts; 0004: invitations, org_audit; 0005: org_alerts). Empty tables are fine — the CROSS JOIN executes and
    // validates they exist; a missing table throws and the probe reports not-ready.
    try {
      await env.DB.prepare(
        "SELECT 1 FROM workspace_sessions w CROSS JOIN intake i " +
        "CROSS JOIN contact_requests c CROSS JOIN privacy_requests p " +
        "CROSS JOIN intake_attempts n CROSS JOIN invitations v CROSS JOIN org_audit a CROSS JOIN org_alerts l LIMIT 1"
      ).first();
    } catch {
      return json(503, { ok: false });
    }
    return json(200, { ok: true });
  }
  if (pathname === "/intake.js") {
    return new Response(browserScript, { headers: { ...headers, "Content-Type": "text/javascript; charset=utf-8" } });
  }
  const enHome = ["/en", "/en/", "/en/secure", "/en/secure/"].includes(pathname);
  const esHome = ["/es", "/es/", "/es/seguro", "/es/seguro/"].includes(pathname);
  const frHome = ["/securise", "/securise/"].includes(pathname);
  if (pathname !== "/" && !enHome && !esHome && !frHome) {
    return json(404, { error: "not_found" });
  }
  const locale = pathname === "/" ? negotiateLocale(request) : esHome ? "es" : enHome ? "en" : "fr";
  return new Response(render(locale), {
    headers: { ...headers, "Content-Type": "text/html; charset=utf-8", "Set-Cookie": `crypt4_lang=${locale}; Path=/; Max-Age=31536000; SameSite=Lax` },
  });
}

export default {
  async fetch(request, env) {
    let response;
    try {
      response = await route(request, env);
    } catch {
      response = json(503, { error: "service_unavailable" });
    }
    if (request.method === "HEAD") {
      return new Response(null, { status: response.status, headers: response.headers });
    }
    return response;
  },
};
