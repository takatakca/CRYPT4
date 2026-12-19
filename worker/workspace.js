import { configFor, finishLogin, getSession, logout, startLogin, sessionSummary, revokeOtherSessions } from "./identity.js";
import { purgeExpired } from "./retention.js";

const css = `
:root{color-scheme:dark;font:16px/1.6 system-ui;background:#06111f;color:#eaf4ff}
body{max-width:68rem;margin:0 auto;padding:1.5rem}a{color:#a3d7ff}header{display:flex;gap:1rem;justify-content:space-between;align-items:center;border-bottom:1px solid #304b63;padding-bottom:1rem}
h1,h2,h3{line-height:1.2}input,select{font:inherit;padding:.35rem;border-radius:.4rem;border:1px solid #304b63;background:#0b1c32;color:#eaf4ff;max-width:100%}section{margin:2rem 0}ul{padding-left:1.25rem}.table{overflow:auto}
table{width:100%;border-collapse:collapse;min-width:38rem}th,td{text-align:left;border-bottom:1px solid #304b63;padding:.65rem;vertical-align:top}
button{background:#8dccff;color:#0b1c32;border:0;border-radius:.5rem;padding:.45rem .8rem;font:inherit;font-weight:650;cursor:pointer}
:focus-visible{outline:3px solid #92d1ff;outline-offset:4px}textarea{font:inherit;width:100%;max-width:40rem;border-radius:.4rem;border:1px solid #304b63;background:#0b1c32;color:#eaf4ff}.stack label{display:block;margin:.5rem 0}.alerts{list-style:none;padding:0}.alert{border-left:4px solid #8dccff;padding:.25rem .75rem;margin:.75rem 0}.alert.urgent{border-color:#ff9b8d}.alert .body{white-space:pre-line;margin:.25rem 0}.qr svg{background:#fff;padding:.5rem;border-radius:.5rem;max-width:100%;height:auto}a,td{overflow-wrap:anywhere}
`;
// Organization self-service administration (org_admin): see worker/org-admin.js.
import { adminPanels, adminWords, handleAdmin, renderAdmin, renderJoin } from "./org-admin.js";
import { memberAlerts, renderMemberAlerts } from "./org-alerts.js";

const words = {
  fr: {
    sessions: "Connexions à l’espace", active: "Sessions actives", revokeOthers: "Déconnecter les autres sessions", sessionNote: "Cette action conserve votre connexion actuelle. Elle ne déconnecte pas la messagerie Android ni votre compte TAKATAK.", revoked: "Les autres sessions de cet espace ont été déconnectées.", title: "Espace CRYPT4", home: "Accueil CRYPT4", alt: "English", signIn: "Continuer avec TAKATAK",
    unavailable: "La connexion TAKATAK attend l’enregistrement du client CRYPT4.",
    failed: "La connexion n’a pas abouti. Réessayez depuis cette page.", signOut: "Se déconnecter",
    organizations: "Mes organisations", empty: "Aucun accès CRYPT4 n’est associé à ce compte.",
    intake: "Demandes reçues", intakeEmpty: "Aucune demande à afficher.", action: "Action",
    organization: "Organisation", email: "Courriel", state: "Statut", kind: "Type",
    received: "Reçue", in_review: "En traitement", closed: "Terminée", demo: "Démo", partner: "Partenariat",
    review: "Traiter", close: "Clore", org_admin: "Administration", member: "Membre",
    contactReq: "Demandes commerciales", privacyReq: "Demandes Loi 25 (vie privée)",
    name: "Nom", phone: "Téléphone", right: "Droit", consultation: "Consultation", newsletter: "Infolettre",
    access: "Accès", rectification: "Rectification", deletion: "Suppression",
    noContact: "Aucune demande commerciale.", noPrivacy: "Aucune demande relative à la vie privée.",
  },
  en: {
    sessions: "Workspace connections", active: "Active sessions", revokeOthers: "Sign out other sessions", sessionNote: "Your current connection stays active. This does not sign out Android messaging or your TAKATAK account.", revoked: "Other sessions in this workspace have been signed out.", title: "CRYPT4 workspace", home: "CRYPT4 home", alt: "Français", signIn: "Continue with TAKATAK",
    unavailable: "TAKATAK sign-in is awaiting CRYPT4 client registration.",
    failed: "Sign-in did not complete. Try again from this page.", signOut: "Sign out",
    organizations: "My organizations", empty: "There is no CRYPT4 access associated with this account.",
    intake: "Incoming requests", intakeEmpty: "No requests to display.", action: "Action",
    organization: "Organization", email: "Email", state: "Status", kind: "Type",
    received: "Received", in_review: "In review", closed: "Closed", demo: "Demo", partner: "Partnership",
    review: "Review", close: "Close", org_admin: "Administrator", member: "Member",
    contactReq: "Commercial requests", privacyReq: "Law 25 (privacy) requests",
    name: "Name", phone: "Phone", right: "Right", consultation: "Consultation", newsletter: "Newsletter",
    access: "Access", rectification: "Rectification", deletion: "Deletion",
    noContact: "No commercial requests.", noPrivacy: "No privacy requests.",
  },
};

function escape(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
}

function localLinks(locale) {
  return locale === "fr"
    ? { home: "/securise/", alternate: "/en/workspace/", self: "/espace/" }
    : { home: "/en/secure/", alternate: "/espace/", self: "/en/workspace/" };
}

export async function accountData(env, user) {
  const memberships = await env.DB.prepare(
    "SELECT o.id, o.name, m.role FROM memberships m JOIN organizations o ON o.id = m.organization_id " +
    "WHERE m.issuer = ? AND m.subject = ? AND m.revoked_at IS NULL AND o.status = 'active' ORDER BY o.name, o.id"
  ).bind(user.issuer, user.subject).all();
  const operator = await env.DB.prepare(
    "SELECT 1 AS enabled FROM operators WHERE issuer = ? AND subject = ? AND revoked_at IS NULL"
  ).bind(user.issuer, user.subject).first();
  return { memberships: memberships.results, operator: Boolean(operator) };
}

async function inbox(env, user) {
  const result = await env.DB.prepare(
    "SELECT i.id, i.organization, i.email, i.kind, i.status FROM intake i WHERE " +
    "EXISTS (SELECT 1 FROM operators WHERE issuer = ? AND subject = ? AND revoked_at IS NULL) " +
    "ORDER BY CASE i.status WHEN 'received' THEN 0 WHEN 'in_review' THEN 1 ELSE 2 END, i.created_at DESC LIMIT 50"
  ).bind(user.issuer, user.subject).all();
  return result.results;
}

// Operator-gated views of the commercial and Law 25 request tables. The
// EXISTS clause means a row is returned only when the signed-in subject is an
// active operator, the same guard the intake inbox uses.
async function contactInbox(env, user) {
  const result = await env.DB.prepare(
    "SELECT c.id, c.name, c.email, c.phone, c.kind, c.status FROM contact_requests c WHERE " +
    "EXISTS (SELECT 1 FROM operators WHERE issuer = ? AND subject = ? AND revoked_at IS NULL) " +
    "ORDER BY CASE c.status WHEN 'received' THEN 0 WHEN 'in_review' THEN 1 ELSE 2 END, c.created_at DESC LIMIT 50"
  ).bind(user.issuer, user.subject).all();
  return result.results;
}

async function privacyInbox(env, user) {
  const result = await env.DB.prepare(
    "SELECT p.id, p.email, p.request_right, p.status FROM privacy_requests p WHERE " +
    "EXISTS (SELECT 1 FROM operators WHERE issuer = ? AND subject = ? AND revoked_at IS NULL) " +
    "ORDER BY CASE p.status WHEN 'received' THEN 0 WHEN 'in_review' THEN 1 ELSE 2 END, p.created_at DESC LIMIT 50"
  ).bind(user.issuer, user.subject).all();
  return result.results;
}

function render(locale, config, data, submitted, failed, sessions, revoked, contactReqs, privacyReqs, extra = {}) {
  const c = words[locale];
  const paths = localLinks(locale);
  const title = escape(c.title);
  const header = `<header><a href="${paths.home}">${c.home}</a><a href="${paths.alternate}">${c.alt}</a>` +
    (data ? `<form method="post" action="/auth/logout?lang=${locale}"><button>${c.signOut}</button></form>` : "") + "</header>";
  let access;
  if (!data) {
    access = config ? `<p><a href="/auth/start?lang=${locale}">${c.signIn}</a></p>` : `<p>${c.unavailable}</p>`;
  } else {
    const items = data.memberships.map((org) => `<li>${escape(org.name)} · ${escape(c[org.role])}</li>`).join("");
    access = `<section><h2>${c.organizations}</h2>${items ? "<ul>" + items + "</ul>" : "<p>" + c.empty + "</p>"}</section>`;
  }
  if (extra.notice) access = `<p role="status">${escape(extra.notice)}</p>` + access;
  access = (extra.alerts ?? "") + access;
  access += extra.join ?? "";
  access += extra.admin ?? "";
  if (sessions) access += `<section><h2>${c.sessions}</h2><p>${c.active}: ${sessions.active}</p><p>${c.sessionNote}</p>${revoked ? `<p role="status">${c.revoked}</p>` : ""}<form method="post" action="/v1/session/revoke-others?lang=${locale}"><button>${c.revokeOthers}</button></form></section>`;
  const rows = submitted?.map((item) => {
    const next = { received: "in_review", in_review: "closed" }[item.status];
    const update = next ? `<form method="post" action="/v1/operator/intake/${escape(item.id)}/${next}?lang=${locale}"><button>${next === "closed" ? c.close : c.review}</button></form>` : "";
    return `<tr><td>${escape(item.organization)}</td><td>${escape(item.email)}</td><td>${escape(c[item.kind])}</td><td>${escape(c[item.status])}</td><td>${update}</td></tr>`;
  }).join("");
  const table = rows
    ? `<div class="table"><table><thead><tr><th>${c.organization}</th><th>${c.email}</th><th>${c.kind}</th><th>${c.state}</th><th>${c.action}</th></tr></thead><tbody>${rows}</tbody></table></div>`
    : `<p>${c.intakeEmpty}</p>`;
  const operations = submitted ? `<section><h2>${c.intake}</h2>${table}</section>` : "";
  const contactRows = contactReqs?.map((item) => {
    const next = { received: "in_review", in_review: "closed" }[item.status];
    const update = next ? `<form method="post" action="/v1/operator/contact/${escape(item.id)}/${next}?lang=${locale}"><button>${next === "closed" ? c.close : c.review}</button></form>` : "";
    return `<tr><td>${escape(item.name)}</td><td>${escape(item.email)}</td><td>${escape(item.phone)}</td><td>${escape(c[item.kind] ?? item.kind)}</td><td>${escape(c[item.status])}</td><td>${update}</td></tr>`;
  }).join("");
  const contactOps = contactReqs ? `<section><h2>${c.contactReq}</h2>${contactRows
    ? `<div class="table"><table><thead><tr><th>${c.name}</th><th>${c.email}</th><th>${c.phone}</th><th>${c.kind}</th><th>${c.state}</th><th>${c.action}</th></tr></thead><tbody>${contactRows}</tbody></table></div>`
    : `<p>${c.noContact}</p>`}</section>` : "";
  const privacyRows = privacyReqs?.map((item) => {
    const next = { received: "in_review", in_review: "closed" }[item.status];
    const update = next ? `<form method="post" action="/v1/operator/privacy/${escape(item.id)}/${next}?lang=${locale}"><button>${next === "closed" ? c.close : c.review}</button></form>` : "";
    return `<tr><td>${escape(item.email)}</td><td>${escape(c[item.request_right] ?? item.request_right)}</td><td>${escape(c[item.status])}</td><td>${update}</td></tr>`;
  }).join("");
  const privacyOps = privacyReqs ? `<section><h2>${c.privacyReq}</h2>${privacyRows
    ? `<div class="table"><table><thead><tr><th>${c.email}</th><th>${c.right}</th><th>${c.state}</th><th>${c.action}</th></tr></thead><tbody>${privacyRows}</tbody></table></div>`
    : `<p>${c.noPrivacy}</p>`}</section>` : "";
  return `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex,nofollow"><title>${title}</title><style>${css}</style></head><body>${header}<main><h1>${title}</h1>${failed && !data ? `<p role="alert">${c.failed}</p>` : ""}${access}${operations}${contactOps}${privacyOps}</main></body></html>`;
}

export async function workspaceRoute(request, env, json, headers) {
  const url = new URL(request.url);
  const path = url.pathname;
  const config = configFor(env);
  const english = url.searchParams.get("lang") === "en" || path === "/en/workspace/";
  const locale = english ? "en" : "fr";
  if (path === "/auth/start" || path === "/auth/callback") {
    if (request.method !== "GET") return json(405, { error: "method" }, { Allow: "GET" });
    if (!config) return json(503, { error: "identity_not_configured" });
    return path === "/auth/start" ? startLogin(request, env, config) : finishLogin(request, env, config);
  }

  if (path === "/espace/" || path === "/en/workspace/") {
    if (!["GET", "HEAD"].includes(request.method)) return json(405, { error: "method" }, { Allow: "GET, HEAD" });
    const user = await getSession(request, env, config);
    const data = user ? await accountData(env, user) : null;
    const submitted = data?.operator ? await inbox(env, user) : null;
    const contactReqs = data?.operator ? await contactInbox(env, user) : null;
    const privacyReqs = data?.operator ? await privacyInbox(env, user) : null;
    const failed = url.searchParams.has(english ? "signin" : "connexion");
    const statusCode = url.searchParams.get("admin");
    const notice = url.searchParams.get("joined") === "1" ? adminWords[locale].joined
      : Object.hasOwn(adminWords[locale].status, statusCode ?? "") ? adminWords[locale].status[statusCode] : null;
    const extra = {
      notice,
      join: renderJoin(locale, Boolean(user), url.searchParams.get("invitation")),
      alerts: user ? renderMemberAlerts(locale, await memberAlerts(env, user)) : "",
      admin: user ? renderAdmin(locale, await adminPanels(env, user), user, words[locale]) : "",
    };
    return new Response(render(locale, config, data, submitted, failed, user ? await sessionSummary(env, user) : null, url.searchParams.get("sessions") === "revoked", contactReqs, privacyReqs, extra), {
      headers: { ...headers, "Content-Type": "text/html; charset=utf-8" },
    });
  }

  if (path === "/v1/session/alerts") {
    if (!["GET", "HEAD"].includes(request.method)) return json(405, { error: "method" }, { Allow: "GET, HEAD" });
    const user = await getSession(request, env, config);
    if (!user) return json(401, { error: "sign_in_required" });
    return json(200, { alerts: await memberAlerts(env, user) });
  }

  if (path === "/v1/session/context" || path === "/v1/session/summary") {
    if (!["GET", "HEAD"].includes(request.method)) return json(405, { error: "method" }, { Allow: "GET, HEAD" });
    const user = await getSession(request, env, config);
    if (!user) return json(401, { error: "sign_in_required" });
    return json(200, path === "/v1/session/summary" ? await sessionSummary(env, user) : await accountData(env, user));
  }

  const adminPath = path.startsWith("/v1/org/") || path === "/v1/invitations/redeem";
  if (path !== "/auth/logout" && path !== "/v1/session/revoke-others" && !path.startsWith("/v1/operator/") && !adminPath) return null;
  if (request.method !== "POST") return json(405, { error: "method" }, { Allow: "POST" });
  const origin = request.headers.get("origin");
  const site = request.headers.get("sec-fetch-site");
  const sameOriginNavigation = (origin === null || origin === "null") && site === "same-origin";
  if (!config || (origin !== config.origin && !sameOriginNavigation) || (site && site !== "same-origin")) {
    return json(403, { error: "origin" });
  }
  if (path === "/auth/logout") return logout(request, env, locale);

  const user = await getSession(request, env, config);
  if (!user) return json(401, { error: "sign_in_required" });
  if (adminPath) {
    const result = await handleAdmin(request, env, user, path, config.origin, localLinks(locale).self, locale);
    if (result.location) return new Response(null, { status: 303, headers: { ...headers, Location: result.location } });
    if (result.html) {
      const page = render(locale, config, await accountData(env, user), null, false, null, false, null, null, { admin: result.html });
      return new Response(page, { headers: { ...headers, "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
    }
    return json(result.status, { error: result.status === 400 ? "invalid" : "not_found" });
  }
  if (path === "/v1/session/revoke-others") {
    await revokeOtherSessions(env, user);
    return new Response(null, { status: 303, headers: { ...headers, Location: localLinks(locale).self + "?sessions=revoked" } });
  }
  if (path === "/v1/operator/retention/run") {
    // Operator-gated Law 25 retention purge. Duration is owner-set via
    // CRYPT4_RETENTION_DAYS; when unset, purgeExpired reports configured:false
    // and deletes nothing. Non-operators get 404 (same opacity as other ops routes).
    const operator = await env.DB.prepare(
      "SELECT 1 AS ok FROM operators WHERE issuer = ? AND subject = ? AND revoked_at IS NULL"
    ).bind(user.issuer, user.subject).first();
    if (!operator) return json(404, { error: "not_found" });
    const outcome = await purgeExpired(env);
    return json(200, outcome);
  }
  const match = path.match(/^\/v1\/operator\/(intake|contact|privacy)\/([a-f\d-]{36})\/(in_review|closed)$/);
  if (!match) return json(404, { error: "not_found" });
  const [, area, id, next] = match;
  // Table name comes from this fixed whitelist, never from user input.
  const table = { intake: "intake", contact: "contact_requests", privacy: "privacy_requests" }[area];
  const former = next === "in_review" ? "received" : "in_review";
  const result = await env.DB.prepare(
    "UPDATE " + table + " SET status = ? WHERE id = ? AND status = ? AND " +
    "EXISTS (SELECT 1 FROM operators WHERE issuer = ? AND subject = ? AND revoked_at IS NULL) RETURNING id"
  ).bind(next, id, former, user.issuer, user.subject).first();
  if (!result) return json(404, { error: "request_unavailable" });
  return new Response(null, { status: 303, headers: { ...headers, Location: localLinks(locale).self } });
}
