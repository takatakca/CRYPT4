// CRYPT4 commercial, legal and Law 25 compliance surface.
//
// Self-contained so it does not destabilize the tested marketing/intake/OIDC
// routes in index.js and workspace.js. It adds, in French / English / Spanish:
//   - a Law 25 privacy policy with a functional rights-request form,
//   - an end-user agreement (Québec/Canada, lawful use only),
//   - a commercial offers page (3/6-month plans, cyber-services catalogue),
//   - demo, consultation, partner and newsletter request forms,
//   - the public POST endpoints that store those requests (SMTP ack gated off).
//
// Every claim stays within what CRYPT4 can honestly stand behind: no evasion,
// anti-forensic, IMEI, or "defeat lawful process" features are described or
// built. Device-security wording is standard enterprise MDM (remote wipe on
// loss/theft, PIN-protected work profile, admin-controlled updates).
import { normalizeContact, normalizePrivacy, CONTACT_KINDS, PRIVACY_RIGHTS } from "./forms.js";

// Email acknowledgement is injected by the Node runtime as env.acknowledge
// (see scripts/serve.mjs). The Worker/browser bundle never imports the SMTP
// client, so node:net/node:tls stay out of the bundled output. Sending is
// gated off by default inside that transport regardless.
async function acknowledge(env, category, to, reference, locale) {
  if (typeof env.acknowledge !== "function") return;
  try { await env.acknowledge(category, to, reference, locale); } catch { /* storage already succeeded */ }
}

const notice = "2026-12-07";
const maxBody = 8192;
const requestKeyFormat = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const privacyOfficer = "Pierre Lévesque";
const privacyEmail = "confidentialite@mimt.ca";

const css = `
:root{color-scheme:dark;--ink:#eef6ff;--text:#a9c1d9;--bg:#06111f;--panel:#0b1d32;--line:#233d59;--blue:#84c7ff;--action:#8dccff}
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.6 system-ui,sans-serif}
a{color:var(--blue)}:focus-visible{outline:3px solid #a4d9ff;outline-offset:4px}
.wrap{width:min(1100px,calc(100% - 40px));margin:auto}
header{border-bottom:1px solid var(--line)}nav{min-height:72px;display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap}
nav .links{display:flex;gap:18px;align-items:center;flex-wrap:wrap}.brand{font-weight:850;letter-spacing:.06em;text-decoration:none;color:var(--ink)}.mark{color:var(--blue)}
.locales{display:flex;gap:8px}.locales a{padding:4px 9px;border:1px solid var(--line);border-radius:7px;text-decoration:none;font-size:.85rem}.locales a[aria-current=true]{background:var(--blue);color:#08192c;font-weight:700}
h1{font-size:clamp(2rem,5vw,3.3rem);letter-spacing:-.04em;line-height:1.05;margin:28px 0 12px}
h2{font-size:clamp(1.4rem,3vw,2rem);margin:36px 0 12px;letter-spacing:-.02em}h3{margin:18px 0 6px}
p,li{color:var(--text)}main{padding-bottom:40px}.lead{font-size:1.15rem;max-width:50rem}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px;margin:18px 0}
.card{padding:20px;background:#0a192a;border:1px solid var(--line);border-radius:14px}.card h3{margin-top:0;color:var(--ink)}
.plan{border:1px solid #446b92}.price{font-size:1.5rem;color:var(--ink);font-weight:800}
form{display:grid;gap:13px;max-width:34rem;margin:18px 0}label{display:grid;gap:6px;font-weight:600;color:var(--ink)}
.consent{grid-template-columns:auto 1fr;display:grid;align-items:start;gap:9px;font-weight:400;color:var(--text)}
input:not([type=checkbox]),select,textarea{width:100%;background:var(--panel);color:var(--ink);border:1px solid #456482;border-radius:8px;padding:10px;font:inherit}textarea{min-height:110px}
.button{display:inline-flex;background:var(--action);color:#08192c;border:0;border-radius:9px;padding:12px 18px;font:inherit;font-weight:740;text-decoration:none;cursor:pointer;justify-self:start}.button:disabled{opacity:.6;cursor:wait}
output{overflow-wrap:anywhere;color:var(--ink)}
.footer{padding:22px 0;border-top:1px solid var(--line);color:var(--text);display:flex;justify-content:space-between;gap:14px;flex-wrap:wrap}
.help{position:fixed;left:18px;bottom:18px;z-index:40}.help a{display:inline-flex;gap:8px;align-items:center;background:#0b1d32;border:1px solid #446b92;border-radius:999px;padding:10px 15px;text-decoration:none;color:var(--ink);box-shadow:0 10px 30px #02091488}
.promo{position:fixed;inset:0;display:none;align-items:center;justify-content:center;background:#02070ecc;z-index:50;padding:20px}.promo[data-open=true]{display:flex}
.promo .box{max-width:30rem;background:#0b1d32;border:1px solid #446b92;border-radius:16px;padding:26px;position:relative}.promo .box h2{margin-top:0}
.promo .x{position:absolute;top:10px;right:14px;background:none;border:0;color:var(--text);font-size:1.4rem;cursor:pointer}
.cookie{position:fixed;left:0;right:0;bottom:0;z-index:45;background:#0b1d32;border-top:1px solid #446b92;padding:12px 16px;display:flex;gap:14px;align-items:center;justify-content:center;flex-wrap:wrap;color:var(--text)}
.cookie[hidden]{display:none}.cookie .button{padding:8px 14px}
@media(max-width:620px){.help{left:12px;bottom:76px}}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
`;

function escape(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// ---- Route table: path -> { page, locale } ------------------------------
const PAGES = {
  "/securise/confidentialite/": { page: "privacy", locale: "fr" },
  "/en/secure/privacy/": { page: "privacy", locale: "en" },
  "/es/seguro/privacidad/": { page: "privacy", locale: "es" },
  "/securise/conditions/": { page: "terms", locale: "fr" },
  "/en/secure/terms/": { page: "terms", locale: "en" },
  "/es/seguro/condiciones/": { page: "terms", locale: "es" },
  "/securise/offres/": { page: "offers", locale: "fr" },
  "/en/secure/plans/": { page: "offers", locale: "en" },
  "/es/seguro/planes/": { page: "offers", locale: "es" },
  "/securise/demo/": { page: "demo", locale: "fr" },
  "/en/secure/demo/": { page: "demo", locale: "en" },
  "/es/seguro/demo/": { page: "demo", locale: "es" },
  "/securise/consultation/": { page: "consultation", locale: "fr" },
  "/en/secure/consultation/": { page: "consultation", locale: "en" },
  "/es/seguro/consulta/": { page: "consultation", locale: "es" },
  "/securise/partenaires/": { page: "partner", locale: "fr" },
  "/en/secure/partners/": { page: "partner", locale: "en" },
  "/es/seguro/socios/": { page: "partner", locale: "es" },
};

// Equivalent paths per page, for the language switcher.
const ALT = {
  privacy: { fr: "/securise/confidentialite/", en: "/en/secure/privacy/", es: "/es/seguro/privacidad/" },
  terms: { fr: "/securise/conditions/", en: "/en/secure/terms/", es: "/es/seguro/condiciones/" },
  offers: { fr: "/securise/offres/", en: "/en/secure/plans/", es: "/es/seguro/planes/" },
  demo: { fr: "/securise/demo/", en: "/en/secure/demo/", es: "/es/seguro/demo/" },
  consultation: { fr: "/securise/consultation/", en: "/en/secure/consultation/", es: "/es/seguro/consulta/" },
  partner: { fr: "/securise/partenaires/", en: "/en/secure/partners/", es: "/es/seguro/socios/" },
};
const HOME = { fr: "/securise/", en: "/en/secure/", es: "/es/seguro/" };

const LABELS = {
  fr: { brand: "MIMT / CRYPT4", home: "Accueil", offers: "Offres", demo: "Démo", consultation: "Consultation", partners: "Partenaires", privacy: "Confidentialité", terms: "Conditions", security: "Sécurité", help: "Aide et soutien", service: "Un projet MIMT · GROUPE TAKATAK" },
  en: { brand: "MIMT / CRYPT4", home: "Home", offers: "Plans", demo: "Demo", consultation: "Consultation", partners: "Partners", privacy: "Privacy", terms: "Terms", security: "Security", help: "Help and support", service: "A MIMT project · GROUPE TAKATAK" },
  es: { brand: "MIMT / CRYPT4", home: "Inicio", offers: "Planes", demo: "Demo", consultation: "Consulta", partners: "Socios", privacy: "Privacidad", terms: "Condiciones", security: "Seguridad", help: "Ayuda y soporte", service: "Un proyecto MIMT · GROUPE TAKATAK" },
};

const SECURITY_PATH = { fr: "/securise/securite/", en: "/en/secure/security/", es: "/en/secure/security/" };

function chrome(locale, page, bodyHtml, env) {
  const L = LABELS[locale];
  const alt = page && ALT[page] ? ALT[page] : HOME;
  const locales = ["fr", "en", "es"].map((code) =>
    `<a href="${alt[code]}" hreflang="${code}" lang="${code}"${code === locale ? ' aria-current="true"' : ""}>${code.toUpperCase()}</a>`
  ).join("");
  const nav = `<header><nav class="wrap"><a class="brand" href="${HOME[locale]}"><span class="mark">◈</span> ${L.brand}</a>` +
    `<div class="links"><a href="${ALT.offers[locale]}">${L.offers}</a><a href="${ALT.demo[locale]}">${L.demo}</a>` +
    `<a href="${ALT.consultation[locale]}">${L.consultation}</a><a href="${ALT.partner[locale]}">${L.partners}</a>` +
    `<a href="${ALT.privacy[locale]}">${L.privacy}</a><a href="${ALT.terms[locale]}">${L.terms}</a>` +
    `<span class="locales">${locales}</span></div></nav></header>`;
  const footer = `<footer class="wrap footer"><span>${L.service}</span><span><a href="${ALT.privacy[locale]}">${L.privacy}</a> · <a href="${ALT.terms[locale]}">${L.terms}</a> · <a href="${SECURITY_PATH[locale]}">${L.security}</a></span></footer>`;
  const help = `<div class="help"><a href="${ALT.consultation[locale]}">💬 ${L.help}</a></div>`;
  return `<!doctype html><html lang="${locale}"><head><meta charset="utf-8">` +
    `<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow">` +
    `<title>${escape(L.brand)}</title><style>${css}</style><script type="module" src="/forms.js"></script></head>` +
    `<body>${nav}<main class="wrap">${bodyHtml}</main>${footer}${help}${cookieBanner(locale)}${promo(locale, env)}</body></html>`;
}

function cookieBanner(locale) {
  const t = {
    fr: { m: "Ce site n'utilise que des témoins essentiels : votre choix de langue et, dans l'espace client, votre session. Aucun témoin publicitaire.", b: "J'ai compris", d: "Détails" },
    en: { m: "This site uses only essential cookies: your language choice and, in the client workspace, your session. No advertising cookies.", b: "Got it", d: "Details" },
    es: { m: "Este sitio solo usa cookies esenciales: su idioma y, en el espacio de cliente, su sesión. Sin cookies publicitarias.", b: "Entendido", d: "Detalles" },
  }[locale];
  return `<div class="cookie" id="cookie" data-cookie hidden><span>${t.m}</span>` +
    `<a href="${ALT.privacy[locale]}">${t.d}</a>` +
    `<button class="button" type="button" data-cookie-ok>${t.b}</button></div>`;
}

function promo(locale, env) {
  const discount = env?.CRYPT4_NEW_CUSTOMER_DISCOUNT;
  if (!discount) return ""; // No invented value: shown only when the owner sets one.
  const t = {
    fr: { h: "Offre nouveau client", p: `Inscrivez-vous à l'infolettre et profitez de ${escape(discount)} sur votre première commande d'entreprise.`, e: "Courriel", b: "M'inscrire", x: "Fermer" },
    en: { h: "New customer offer", p: `Join the newsletter and get ${escape(discount)} off your first business order.`, e: "Email", b: "Sign up", x: "Close" },
    es: { h: "Oferta nuevo cliente", p: `Suscríbase al boletín y obtenga ${escape(discount)} en su primer pedido empresarial.`, e: "Correo", b: "Suscribirme", x: "Cerrar" },
  }[locale];
  return `<div class="promo" id="promo" data-promo><div class="box"><button class="x" data-promo-close aria-label="${t.x}">×</button>` +
    `<h2>${t.h}</h2><p>${t.p}</p><form data-form="newsletter" data-notice="${notice}"><label>${t.e}<input type="email" name="email" maxlength="254" required></label>` +
    `<label class="consent"><input type="checkbox" name="accepted" required> <span>${consentLine(locale)}</span></label>` +
    `<button class="button" type="submit">${t.b}</button><output aria-live="polite"></output></form></div></div>`;
}

function consentLine(locale) {
  return {
    fr: `J'accepte que CRYPT4 (responsable : ${privacyOfficer}) conserve ces renseignements pour traiter ma demande, conformément à la politique de confidentialité.`,
    en: `I agree that CRYPT4 (officer: ${privacyOfficer}) may keep this information to handle my request, per the privacy policy.`,
    es: `Acepto que CRYPT4 (responsable: ${privacyOfficer}) conserve esta información para tramitar mi solicitud, según la política de privacidad.`,
  }[locale];
}

// ---- Legal + marketing copy ---------------------------------------------
function privacyBody(locale) {
  const link = ALT.privacy;
  const rightsForm = privacyForm(locale);
  const blocks = {
    fr: `<h1>Politique de confidentialité</h1>
<p class="lead">CRYPT4, un service de MIMT (GROUPE TAKATAK), respecte la Loi sur la protection des renseignements personnels dans le secteur privé du Québec (Loi 25) et la législation canadienne applicable.</p>
<h2>Responsable de la protection des renseignements personnels</h2>
<p>Le responsable est <strong>${privacyOfficer}</strong>. Pour toute question ou pour exercer vos droits : <a href="mailto:${privacyEmail}">${privacyEmail}</a>.</p>
<h2>Renseignements recueillis et fins</h2>
<p>Nous recueillons uniquement les renseignements que vous nous transmettez par nos formulaires (nom, courriel, téléphone, organisation, message, moyen de contact sécurisé) afin de répondre à vos demandes de démonstration, de consultation, de partenariat ou d'infolettre. Nous n'utilisons ces renseignements que pour la fin pour laquelle vous les avez fournis.</p>
<h2>Consentement et témoins</h2>
<p>Votre consentement est demandé explicitement avant tout enregistrement. Le site n'utilise pas de témoins de suivi publicitaire. Un témoin strictement nécessaire mémorise votre choix de langue, et des témoins de session servent uniquement à l'authentification de l'espace client. Vous pouvez les refuser via la bannière de consentement; les fonctions essentielles restent accessibles.</p>
<h2>Conservation</h2>
<p>Les renseignements sont conservés le temps nécessaire au traitement de votre demande, puis détruits selon notre calendrier de conservation. Aucune donnée n'est vendue ni transmise à des fins commerciales de tiers.</p>
<h2>Hébergement</h2>
<p>Les données sont hébergées sur une base PostgreSQL auto-hébergée (Coolify). Les courriels, lorsqu'ils sont activés, sont envoyés par SMTP seulement.</p>
<h2>Vos droits</h2>
<p>Vous avez le droit d'accès, de rectification et de suppression de vos renseignements, ainsi que le droit de retirer votre consentement. Utilisez le formulaire ci-dessous; nous répondons dans les délais prévus par la Loi 25.</p>
${rightsForm}
<p>Vous pouvez aussi porter plainte auprès de la Commission d'accès à l'information du Québec.</p>`,
    en: `<h1>Privacy policy</h1>
<p class="lead">CRYPT4, a MIMT (GROUPE TAKATAK) service, complies with Québec's Act respecting the protection of personal information in the private sector (Law 25) and applicable Canadian law.</p>
<h2>Privacy officer</h2>
<p>The officer responsible is <strong>${privacyOfficer}</strong>. For any question or to exercise your rights: <a href="mailto:${privacyEmail}">${privacyEmail}</a>.</p>
<h2>Information collected and purposes</h2>
<p>We collect only what you submit through our forms (name, email, phone, organization, message, secure contact handle) to answer your demo, consultation, partner or newsletter requests. We use it solely for the purpose you provided it.</p>
<h2>Consent and cookies</h2>
<p>Your consent is requested explicitly before any record is stored. The site uses no advertising or tracking cookies. A strictly necessary cookie remembers your language choice, and session cookies are used only to authenticate the client workspace. You may refuse them through the consent banner; essential functions remain available.</p>
<h2>Retention</h2>
<p>Information is kept only as long as needed to handle your request, then destroyed per our retention schedule. No data is sold or shared for third-party commercial purposes.</p>
<h2>Hosting</h2>
<p>Data is hosted on a self-hosted PostgreSQL database (Coolify). Emails, when enabled, are sent by SMTP only.</p>
<h2>Your rights</h2>
<p>You have the right to access, rectify and delete your information, and to withdraw consent. Use the form below; we respond within the timelines set by Law 25.</p>
${rightsForm}
<p>You may also file a complaint with the Commission d'accès à l'information du Québec.</p>`,
    es: `<h1>Política de privacidad</h1>
<p class="lead">CRYPT4, un servicio de MIMT (GROUPE TAKATAK), cumple con la Ley 25 de Quebec sobre la protección de la información personal en el sector privado y la legislación canadiense aplicable.</p>
<h2>Responsable de la protección de datos</h2>
<p>El responsable es <strong>${privacyOfficer}</strong>. Para cualquier pregunta o para ejercer sus derechos: <a href="mailto:${privacyEmail}">${privacyEmail}</a>.</p>
<h2>Información recopilada y fines</h2>
<p>Solo recopilamos lo que usted nos envía mediante nuestros formularios (nombre, correo, teléfono, organización, mensaje, contacto seguro) para responder a sus solicitudes de demostración, consulta, asociación o boletín. La usamos únicamente para el fin con el que la proporcionó.</p>
<h2>Consentimiento y cookies</h2>
<p>Su consentimiento se solicita explícitamente antes de guardar cualquier registro. El sitio no usa cookies de publicidad ni de seguimiento. Una cookie estrictamente necesaria recuerda su idioma, y las cookies de sesión solo autentican el espacio de cliente. Puede rechazarlas mediante el aviso de consentimiento; las funciones esenciales siguen disponibles.</p>
<h2>Conservación</h2>
<p>La información se conserva solo el tiempo necesario para tramitar su solicitud y luego se destruye según nuestro calendario. No se vende ni se comparte con fines comerciales de terceros.</p>
<h2>Alojamiento</h2>
<p>Los datos se alojan en una base PostgreSQL autoalojada (Coolify). Los correos, cuando están activados, se envían solo por SMTP.</p>
<h2>Sus derechos</h2>
<p>Tiene derecho de acceso, rectificación y supresión de su información, y a retirar su consentimiento. Use el formulario siguiente; respondemos dentro de los plazos de la Ley 25.</p>
${rightsForm}
<p>También puede presentar una queja ante la Commission d'accès à l'information du Québec.</p>`,
  };
  return blocks[locale];
}

function privacyForm(locale) {
  const t = {
    fr: { h: "Exercer un droit", right: "Droit demandé", access: "Accès", rectification: "Rectification", deletion: "Suppression", email: "Courriel associé", details: "Détails (facultatif)", send: "Envoyer la demande", busy: "Envoi…", ok: "Demande reçue. Référence :", err: "Échec de l'envoi. Réessayez." },
    en: { h: "Exercise a right", right: "Requested right", access: "Access", rectification: "Rectification", deletion: "Deletion", email: "Associated email", details: "Details (optional)", send: "Send request", busy: "Sending…", ok: "Request received. Reference:", err: "Could not send. Try again." },
    es: { h: "Ejercer un derecho", right: "Derecho solicitado", access: "Acceso", rectification: "Rectificación", deletion: "Supresión", email: "Correo asociado", details: "Detalles (opcional)", send: "Enviar solicitud", busy: "Enviando…", ok: "Solicitud recibida. Referencia:", err: "No se pudo enviar. Reintente." },
  }[locale];
  return `<form data-form="privacy" data-notice="${notice}" data-busy="${t.busy}" data-ok="${t.ok}" data-err="${t.err}">
<h3>${t.h}</h3>
<label>${t.right}<select name="right">${PRIVACY_RIGHTS.map((r) => `<option value="${r}">${t[r]}</option>`).join("")}</select></label>
<label>${t.email}<input type="email" name="email" maxlength="254" required></label>
<label>${t.details}<textarea name="details" maxlength="4000"></textarea></label>
<label class="consent"><input type="checkbox" name="accepted" required> <span>${consentLine(locale)}</span></label>
<button class="button" type="submit">${t.send}</button><output aria-live="polite"></output></form>`;
}

function termsBody(locale) {
  const blocks = {
    fr: `<h1>Entente d'utilisation</h1>
<p class="lead">La présente entente régit l'utilisation des produits et services CRYPT4 de MIMT (GROUPE TAKATAK). En utilisant CRYPT4, vous acceptez ces conditions.</p>
<h2>1. Licence</h2><p>CRYPT4 vous accorde une licence limitée, non exclusive, incessible et révocable d'utilisation du service et des applications, pour vos activités internes légitimes. Le logiciel et les marques demeurent la propriété de MIMT et de ses concédants.</p>
<h2>2. Usages légitimes seulement</h2><p>CRYPT4 est destiné exclusivement à des usages licites. Il est interdit de l'utiliser pour commettre, faciliter ou dissimuler une activité illégale, pour échapper à l'identification légale ou à un processus judiciaire valide, ou pour détruire des éléments de preuve. Vous êtes responsable du respect des lois applicables dans votre territoire.</p>
<h2>3. Responsabilités de l'utilisateur</h2><p>Vous êtes responsable de la confidentialité de vos accès, de la gestion de vos appareils et de l'exactitude des renseignements fournis. Vous ne devez pas tenter de contourner les mesures de sécurité, ni nuire à l'intégrité ou à la disponibilité du service.</p>
<h2>4. Sécurité des appareils d'entreprise</h2><p>Les fonctions de gestion d'appareil (profil de travail protégé par NIP, effacement à distance en cas de perte ou de vol, pare-feu, mises à jour contrôlées par l'administrateur) s'appliquent selon la configuration convenue avec votre organisation. Les mises à jour de sécurité ne sont pas désactivées.</p>
<h2>5. Absence de garantie</h2><p>Le service est fourni « tel quel ». Aucune garantie implicite de qualité marchande ou d'adéquation à un usage particulier n'est donnée au-delà de ce que la loi exige impérativement.</p>
<h2>6. Limitation de responsabilité</h2><p>Dans les limites permises par la loi, la responsabilité de MIMT se limite au montant payé pour le service au cours des trois mois précédents. MIMT n'est pas responsable des dommages indirects.</p>
<h2>7. Résiliation</h2><p>Nous pouvons suspendre ou résilier l'accès en cas de manquement, notamment un usage illégal. Vous pouvez résilier en tout temps; les dispositions sur la propriété, la responsabilité et la loi applicable survivent.</p>
<h2>8. Droit applicable</h2><p>La présente entente est régie par les lois du Québec et du Canada. Tout litige relève des tribunaux du district de Montréal.</p>`,
    en: `<h1>End-user agreement</h1>
<p class="lead">This agreement governs use of CRYPT4 products and services by MIMT (GROUPE TAKATAK). By using CRYPT4 you accept these terms.</p>
<h2>1. Licence</h2><p>CRYPT4 grants you a limited, non-exclusive, non-transferable, revocable licence to use the service and apps for your legitimate internal activities. The software and marks remain the property of MIMT and its licensors.</p>
<h2>2. Lawful use only</h2><p>CRYPT4 is for lawful purposes only. You may not use it to commit, facilitate or conceal illegal activity, to evade lawful identification or valid legal process, or to destroy evidence. You are responsible for compliance with the laws of your jurisdiction.</p>
<h2>3. User responsibilities</h2><p>You are responsible for keeping your credentials confidential, managing your devices, and the accuracy of the information you provide. You must not attempt to bypass security controls or harm the integrity or availability of the service.</p>
<h2>4. Enterprise device security</h2><p>Device-management features (PIN-protected work profile, remote wipe on loss or theft, firewall, admin-controlled updates) apply per the configuration agreed with your organization. Security updates are not disabled.</p>
<h2>5. No warranty</h2><p>The service is provided "as is". No implied warranty of merchantability or fitness for a particular purpose is given beyond what the law mandatorily requires.</p>
<h2>6. Limitation of liability</h2><p>To the extent permitted by law, MIMT's liability is limited to the amount paid for the service in the preceding three months. MIMT is not liable for indirect damages.</p>
<h2>7. Termination</h2><p>We may suspend or terminate access for breach, including unlawful use. You may terminate at any time; provisions on ownership, liability and governing law survive.</p>
<h2>8. Governing law</h2><p>This agreement is governed by the laws of Québec and Canada. Disputes fall under the courts of the district of Montréal.</p>`,
    es: `<h1>Acuerdo de usuario</h1>
<p class="lead">Este acuerdo rige el uso de los productos y servicios CRYPT4 de MIMT (GROUPE TAKATAK). Al usar CRYPT4 usted acepta estas condiciones.</p>
<h2>1. Licencia</h2><p>CRYPT4 le concede una licencia limitada, no exclusiva, intransferible y revocable para usar el servicio y las aplicaciones en sus actividades internas legítimas. El software y las marcas siguen siendo propiedad de MIMT y sus licenciantes.</p>
<h2>2. Solo usos legítimos</h2><p>CRYPT4 es solo para fines lícitos. No puede usarse para cometer, facilitar u ocultar actividades ilegales, para evadir la identificación legal o un proceso judicial válido, ni para destruir pruebas. Usted es responsable de cumplir las leyes de su jurisdicción.</p>
<h2>3. Responsabilidades del usuario</h2><p>Usted es responsable de la confidencialidad de sus accesos, de la gestión de sus dispositivos y de la exactitud de la información proporcionada. No debe eludir los controles de seguridad ni dañar la integridad o disponibilidad del servicio.</p>
<h2>4. Seguridad de dispositivos de empresa</h2><p>Las funciones de gestión de dispositivos (perfil de trabajo protegido por PIN, borrado remoto por pérdida o robo, cortafuegos, actualizaciones controladas por el administrador) se aplican según la configuración acordada con su organización. Las actualizaciones de seguridad no se desactivan.</p>
<h2>5. Sin garantía</h2><p>El servicio se provee "tal cual". No se otorga garantía implícita de comerciabilidad o idoneidad más allá de lo que exige imperativamente la ley.</p>
<h2>6. Limitación de responsabilidad</h2><p>En la medida permitida por la ley, la responsabilidad de MIMT se limita al importe pagado en los tres meses anteriores. MIMT no responde por daños indirectos.</p>
<h2>7. Terminación</h2><p>Podemos suspender o terminar el acceso por incumplimiento, incluido el uso ilícito. Usted puede terminar en cualquier momento; las cláusulas de propiedad, responsabilidad y ley aplicable subsisten.</p>
<h2>8. Ley aplicable</h2><p>Este acuerdo se rige por las leyes de Quebec y Canadá. Los litigios corresponden a los tribunales del distrito de Montreal.</p>`,
  };
  return blocks[locale];
}

// Owner-set plan prices (Matt, 2026-12-07): 3-month plan $1,000/month;
// 6-month plan $5,000 total. Env vars override these defaults per locale;
// there is no "on request" fallback anymore — the prices are set.
const DEFAULT_PRICES = {
  fr: { m3: "1 000 $ par mois", m6: "5 000 $ pour 6 mois" },
  en: { m3: "$1,000 per month", m6: "$5,000 for 6 months" },
  es: { m3: "1 000 $ al mes", m6: "5 000 $ por 6 meses" },
};

function offersBody(locale, env) {
  const p3 = escape(env?.CRYPT4_PLAN_3M_PRICE || DEFAULT_PRICES[locale].m3);
  const p6 = escape(env?.CRYPT4_PLAN_6M_PRICE || DEFAULT_PRICES[locale].m6);
  const t = {
    fr: {
      h: "Offres entreprise", lead: "Communications chiffrées et sécurité gérée pour les équipes, vendues ouvertement, à des fins légitimes seulement.",
      plans: "Forfaits d'abonnement", m3: "3 mois", m6: "6 mois", data: "Données mondiales incluses",
      feats: "Inclus dans l'abonnement",
      flist: ["Messagerie, appels et messages vocaux chiffrés", "Groupes privés d'équipe", "Coffre-fort chiffré et sauvegarde chiffrée (restauration par mot de passe personnel)", "Gestion d'appareil d'entreprise : profil de travail par NIP, effacement à distance en cas de perte ou de vol, pare-feu", "Mises à jour de sécurité contrôlées par l'administrateur", "Connexion TAKATAK (TAK Auth) et isolation par organisation", "Soutien intégré, par courriel et par billets"],
      cyber: "Catalogue de services cyber",
      clist: ["Réponse aux incidents", "Tests d'intrusion", "Évaluation de base de sécurité", "Gestion des vulnérabilités", "Détection et réponse sur les postes (EDR/XDR)", "Sécurité pare-feu", "Sécurité courriel", "Sécurité Wi-Fi", "Formation des utilisateurs", "Sauvegarde et récupération", "Solutions TI générales"],
      cta: "Demander une démo", cta2: "Parler à un consultant",
    },
    en: {
      h: "Enterprise plans", lead: "Encrypted communications and managed security for teams, sold openly, for lawful purposes only.",
      plans: "Subscription plans", m3: "3 months", m6: "6 months", data: "Worldwide data included",
      feats: "Included with every plan",
      flist: ["Encrypted messaging, calls and voice messages", "Private team groups", "Encrypted vault and encrypted backup (restore with your personal password)", "Enterprise device management: PIN work profile, remote wipe on loss or theft, firewall", "Admin-controlled security updates", "TAKATAK sign-in (TAK Auth) and per-organization isolation", "In-app, email and ticket support"],
      cyber: "Cyber services catalogue",
      clist: ["Incident response", "Penetration testing", "Security baseline assessment", "Vulnerability management", "Endpoint detection and response (EDR/XDR)", "Firewall security", "Email security", "Wi-Fi security", "User training", "Backup and recovery", "General IT solutions"],
      cta: "Request a demo", cta2: "Talk to a consultant",
    },
    es: {
      h: "Planes de empresa", lead: "Comunicaciones cifradas y seguridad gestionada para equipos, vendidas abiertamente, solo para fines lícitos.",
      plans: "Planes de suscripción", m3: "3 meses", m6: "6 meses", data: "Datos mundiales incluidos",
      feats: "Incluido en cada plan",
      flist: ["Mensajería, llamadas y mensajes de voz cifrados", "Grupos privados de equipo", "Caja fuerte cifrada y copia cifrada (restauración con su contraseña personal)", "Gestión de dispositivos de empresa: perfil de trabajo con PIN, borrado remoto por pérdida o robo, cortafuegos", "Actualizaciones de seguridad controladas por el administrador", "Acceso TAKATAK (TAK Auth) e aislamiento por organización", "Soporte integrado, por correo y por tickets"],
      cyber: "Catálogo de servicios cibernéticos",
      clist: ["Respuesta a incidentes", "Pruebas de penetración", "Evaluación de base de seguridad", "Gestión de vulnerabilidades", "Detección y respuesta en endpoints (EDR/XDR)", "Seguridad de cortafuegos", "Seguridad de correo", "Seguridad Wi-Fi", "Formación de usuarios", "Copia y recuperación", "Soluciones TI generales"],
      cta: "Solicitar demo", cta2: "Hablar con un consultor",
    },
  }[locale];
  return `<h1>${t.h}</h1><p class="lead">${t.lead}</p>
<h2>${t.plans}</h2>
<div class="grid">
<div class="card plan"><h3>${t.m3}</h3><p class="price">${p3}</p><p>${t.data}</p></div>
<div class="card plan"><h3>${t.m6}</h3><p class="price">${p6}</p><p>${t.data}</p></div>
</div>
<h2>${t.feats}</h2><ul>${t.flist.map((f) => `<li>${f}</li>`).join("")}</ul>
<h2>${t.cyber}</h2><div class="grid">${t.clist.map((c) => `<div class="card"><h3>${c}</h3></div>`).join("")}</div>
<p><a class="button" href="${ALT.demo[locale]}">${t.cta}</a> <a class="button" href="${ALT.consultation[locale]}">${t.cta2}</a></p>`;
}

function requestForm(locale, kind) {
  const t = {
    fr: { name: "Nom", org: "Organisation", email: "Courriel", phone: "Téléphone", secure: "Contact de messagerie sécurisée (WhatsApp / Threema / Signal)", services: "Services qui vous intéressent", source: "Comment avez-vous entendu parler de nous ?", message: "Message", send: "Envoyer", busy: "Envoi…", ok: "Demande reçue. Référence :", err: "Échec de l'envoi. Réessayez." },
    en: { name: "Name", org: "Organization", email: "Email", phone: "Phone", secure: "Secure messaging contact (WhatsApp / Threema / Signal)", services: "Services you're interested in", source: "How did you hear about us?", message: "Message", send: "Send", busy: "Sending…", ok: "Request received. Reference:", err: "Could not send. Try again." },
    es: { name: "Nombre", org: "Organización", email: "Correo", phone: "Teléfono", secure: "Contacto de mensajería segura (WhatsApp / Threema / Signal)", services: "Servicios de interés", source: "¿Cómo supo de nosotros?", message: "Mensaje", send: "Enviar", busy: "Enviando…", ok: "Solicitud recibida. Referencia:", err: "No se pudo enviar. Reintente." },
  }[locale];
  const consultationFields = kind === "consultation"
    ? `<label>${t.secure}<input name="secureContact" maxlength="120"></label><label>${t.services}<input name="services" maxlength="400"></label><label>${t.source}<input name="source" maxlength="120"></label>`
    : "";
  return `<form data-form="${kind}" data-notice="${notice}" data-busy="${t.busy}" data-ok="${t.ok}" data-err="${t.err}">
<label>${t.name}<input name="name" minlength="2" maxlength="120" required></label>
<label>${t.email}<input type="email" name="email" maxlength="254" required></label>
<label>${t.phone}<input name="phone" maxlength="40"></label>
${consultationFields}
<label>${t.message}<textarea name="message" maxlength="4000"></textarea></label>
<label class="consent"><input type="checkbox" name="accepted" required> <span>${consentLine(locale)}</span></label>
<button class="button" type="submit">${t.send}</button><output aria-live="polite"></output></form>`;
}

function formPageBody(locale, kind) {
  const titles = {
    demo: { fr: "Demande de démonstration", en: "Request a demo", es: "Solicitar una demostración" },
    consultation: { fr: "Parler à un consultant", en: "Talk to a consultant", es: "Hablar con un consultor" },
    partner: { fr: "Programme de partenaires", en: "Partner program", es: "Programa de socios" },
  }[kind][locale];
  const lead = {
    demo: { fr: "Voyez CRYPT4 à l'œuvre. Remplissez le formulaire et notre équipe vous recontacte.", en: "See CRYPT4 in action. Fill the form and our team will contact you.", es: "Vea CRYPT4 en acción. Complete el formulario y nuestro equipo le contactará." },
    consultation: { fr: "Réservez une consultation sur nos services de sécurité. Dites-nous ce qui vous intéresse.", en: "Book a consultation on our security services. Tell us what you need.", es: "Reserve una consulta sobre nuestros servicios de seguridad. Cuéntenos qué necesita." },
    partner: { fr: "Devenez partenaire de distribution autorisé et gérez vos clients depuis le portail.", en: "Become an authorized distribution partner and manage your clients from the portal.", es: "Conviértase en socio de distribución autorizado y gestione a sus clientes desde el portal." },
  }[kind][locale];
  return `<h1>${escape(titles)}</h1><p class="lead">${escape(lead)}</p>${requestForm(locale, kind)}`;
}

// ---- Client script -------------------------------------------------------
const formsScript = `
const RK = () => crypto.randomUUID();
for (const form of document.querySelectorAll("form[data-form]")) {
  const kind = form.dataset.form;
  const out = form.querySelector("output");
  const button = form.querySelector("button[type=submit]");
  let attempt;
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (button.disabled) return;
    const fd = new FormData(form);
    const endpoint = kind === "privacy" ? "/v1/public/privacy-requests" : "/v1/public/contact";
    const payload = kind === "privacy"
      ? { right: fd.get("right"), email: fd.get("email"), details: fd.get("details") || "", locale: document.documentElement.lang, accepted: fd.has("accepted"), notice: form.dataset.notice }
      : { kind, name: fd.get("name") || "", email: fd.get("email"), phone: fd.get("phone") || "", secureContact: fd.get("secureContact") || "", services: fd.get("services") || "", source: fd.get("source") || "", message: fd.get("message") || "", locale: document.documentElement.lang, accepted: fd.has("accepted"), notice: form.dataset.notice };
    const body = JSON.stringify(payload);
    if (attempt?.body !== body) attempt = { body, key: RK() };
    button.disabled = true;
    if (out) out.textContent = form.dataset.busy || "...";
    try {
      const res = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": attempt.key }, body });
      if (!res.ok) throw new Error();
      const { receipt } = await res.json();
      if (out) out.textContent = (form.dataset.ok || "OK") + " " + receipt;
      form.reset();
      attempt = undefined;
      if (kind === "newsletter") try { localStorage.setItem("crypt4_promo", "done"); } catch {}
    } catch {
      if (out) out.textContent = form.dataset.err || "Error";
    } finally {
      button.disabled = false;
    }
  });
}
// Cookie-consent banner: strictly-necessary cookies only; dismissal remembered.
const cookie = document.getElementById("cookie");
if (cookie) {
  let ack = false;
  try { ack = localStorage.getItem("crypt4_cookie") === "ack"; } catch {}
  if (!ack) cookie.hidden = false;
  cookie.querySelector("[data-cookie-ok]")?.addEventListener("click", () => {
    cookie.hidden = true;
    try { localStorage.setItem("crypt4_cookie", "ack"); } catch {}
  });
}
// New-customer discount popup: shown once, never again after signup/close.
const promo = document.getElementById("promo");
if (promo) {
  let seen = false;
  try { seen = localStorage.getItem("crypt4_promo") === "done"; } catch {}
  if (!seen) setTimeout(() => { promo.dataset.open = "true"; }, 1200);
  const close = () => { promo.dataset.open = "false"; try { localStorage.setItem("crypt4_promo", "done"); } catch {} };
  promo.querySelector("[data-promo-close]")?.addEventListener("click", close);
  promo.addEventListener("click", (e) => { if (e.target === promo) close(); });
}
`;

// ---- Storage -------------------------------------------------------------
async function fingerprintOf(object) {
  const bytes = new TextEncoder().encode(JSON.stringify(object));
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function storeContact(env, record, key) {
  const fingerprint = await fingerprintOf(record);
  const id = crypto.randomUUID();
  await env.DB.prepare(
    "INSERT INTO contact_requests (id, request_key, fingerprint, kind, name, email, phone, secure_contact, services, source, message, locale, notice_version, created_at) " +
    "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(request_key) DO NOTHING"
  ).bind(id, key, fingerprint, record.kind, record.name, record.email, record.phone, record.secure_contact, record.services, record.source, record.message, record.locale, record.notice, Date.now()).run();
  const saved = await env.DB.prepare("SELECT id, fingerprint FROM contact_requests WHERE request_key = ?").bind(key).first();
  return { saved, fingerprint, created: saved && saved.id === id };
}

async function storePrivacy(env, record, key) {
  const fingerprint = await fingerprintOf(record);
  const id = crypto.randomUUID();
  await env.DB.prepare(
    "INSERT INTO privacy_requests (id, request_key, fingerprint, request_right, email, details, locale, notice_version, created_at) " +
    "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(request_key) DO NOTHING"
  ).bind(id, key, fingerprint, record.right, record.email, record.details, record.locale, record.notice, Date.now()).run();
  const saved = await env.DB.prepare("SELECT id, fingerprint FROM privacy_requests WHERE request_key = ?").bind(key).first();
  return { saved, fingerprint, created: saved && saved.id === id };
}

// ---- Public endpoint handling -------------------------------------------
async function readJson(request) {
  if (!request.body || Number(request.headers.get("content-length")) > maxBody) return null;
  const reader = request.body.getReader();
  const buffer = new Uint8Array(maxBody);
  let length = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (length + value.byteLength > maxBody) { await reader.cancel(); return null; }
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

function guard(request, env, json) {
  if (env.INTAKE_ENABLED === "false" || !env.DB) return json(503, { error: "intake_unavailable" });
  if (request.headers.get("origin") !== new URL(request.url).origin) return json(403, { error: "origin" });
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") return json(415, { error: "content_type" });
  const key = request.headers.get("idempotency-key");
  if (!key || !requestKeyFormat.test(key)) return json(400, { error: "idempotency_key" });
  return null;
}

async function handleContact(request, env, json) {
  const blocked = guard(request, env, json);
  if (blocked) return blocked;
  const key = request.headers.get("idempotency-key").toLowerCase();
  const record = normalizeContact(await readJson(request), notice);
  if (!record) return json(400, { error: "invalid_request" });
  const { saved, fingerprint, created } = await storeContact(env, record, key);
  if (!saved) return json(503, { error: "storage_unavailable" });
  if (saved.fingerprint !== fingerprint) return json(409, { error: "idempotency_conflict" });
  if (created) await acknowledge(env, record.kind, record.email, saved.id, record.locale);
  return json(created ? 202 : 200, { receipt: saved.id });
}

async function handlePrivacy(request, env, json) {
  const blocked = guard(request, env, json);
  if (blocked) return blocked;
  const key = request.headers.get("idempotency-key").toLowerCase();
  const record = normalizePrivacy(await readJson(request), notice);
  if (!record) return json(400, { error: "invalid_request" });
  const { saved, fingerprint, created } = await storePrivacy(env, record, key);
  if (!saved) return json(503, { error: "storage_unavailable" });
  if (saved.fingerprint !== fingerprint) return json(409, { error: "idempotency_conflict" });
  if (created) await acknowledge(env, "privacy", record.email, saved.id, record.locale);
  return json(created ? 202 : 200, { receipt: saved.id });
}

function langCookie(locale) {
  return `crypt4_lang=${locale}; Path=/; Max-Age=31536000; SameSite=Lax`;
}

// Negotiate a locale for the bare root from the remembered cookie, then the
// Accept-Language header, defaulting to French.
export function negotiateLocale(request) {
  const cookie = (request.headers.get("cookie") ?? "").split(";").map((s) => s.trim());
  const saved = cookie.find((c) => c.startsWith("crypt4_lang="));
  if (saved) {
    const value = saved.slice("crypt4_lang=".length);
    if (["fr", "en", "es"].includes(value)) return value;
  }
  const accept = (request.headers.get("accept-language") ?? "").toLowerCase();
  const first = accept.split(",").map((p) => p.trim().split(";")[0])[0] ?? "";
  if (first.startsWith("es")) return "es";
  if (first.startsWith("en")) return "en";
  return "fr";
}

export const homePaths = HOME;

const RENDERERS = {
  privacy: (locale, env) => privacyBody(locale),
  terms: (locale, env) => termsBody(locale),
  offers: (locale, env) => offersBody(locale, env),
  demo: (locale) => formPageBody(locale, "demo"),
  consultation: (locale) => formPageBody(locale, "consultation"),
  partner: (locale) => formPageBody(locale, "partner"),
};

// Main entry. Returns a Response for a handled path, otherwise null.
export async function commerceRoute(request, env, json, headers) {
  const { pathname } = new URL(request.url);
  const method = request.method;

  if (pathname === "/forms.js") {
    if (!["GET", "HEAD"].includes(method)) return json(405, { error: "method" }, { Allow: "GET, HEAD" });
    return new Response(formsScript, { headers: { ...headers, "Content-Type": "text/javascript; charset=utf-8" } });
  }
  if (pathname === "/v1/public/contact") {
    if (method !== "POST") return json(405, { error: "method" }, { Allow: "POST" });
    return handleContact(request, env, json);
  }
  if (pathname === "/v1/public/privacy-requests") {
    if (method !== "POST") return json(405, { error: "method" }, { Allow: "POST" });
    return handlePrivacy(request, env, json);
  }
  const match = PAGES[pathname];
  if (match) {
    if (!["GET", "HEAD"].includes(method)) return json(405, { error: "method" }, { Allow: "GET, HEAD" });
    const body = RENDERERS[match.page](match.locale, env);
    return new Response(chrome(match.locale, match.page, body, env), {
      headers: { ...headers, "Content-Type": "text/html; charset=utf-8", "Set-Cookie": langCookie(match.locale) },
    });
  }
  return null;
}
