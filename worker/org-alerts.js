// Organization alert broadcast: an active org_admin publishes a short notice
// (info or urgent) that every active member of the organization sees in the
// workspace and through GET /v1/session/alerts (for the future mobile client).
// Alerts expire on their own and can be withdrawn; both actions go to org_audit.
// No external delivery (email, SMS, push) happens here.

export const ALERT_LIMITS = { title: 120, body: 1000, maxActive: 20, defaultHours: 72, maxHours: 720 };
const SEVERITIES = new Set(["info", "urgent"]);

export const alertWords = {
  fr: {
    alerts: "Alertes de l’organisation", noAlerts: "Aucune alerte en cours.",
    urgent: "Urgent", info: "Information", until: "jusqu’au",
    publish: "Publier une alerte", title: "Titre", body: "Message", severity: "Niveau", hours: "Durée (heures)",
    active: "Alertes en cours", withdraw: "Retirer", from: "Organisation",
    alert_published: "Alerte publiée", alert_withdrawn: "Alerte retirée",
    status: {
      alert_published: "Alerte publiée aux membres de l’organisation.",
      alert_withdrawn: "Alerte retirée.",
      alert_invalid: "Alerte refusée : vérifiez le titre (120 caractères au plus), le message (1000 au plus) et la durée (1 à 720 heures).",
      alert_too_many: "Trop d’alertes en cours : retirez-en avant d’en publier d’autres.",
    },
  },
  en: {
    alerts: "Organization alerts", noAlerts: "No current alerts.",
    urgent: "Urgent", info: "Information", until: "until",
    publish: "Publish an alert", title: "Title", body: "Message", severity: "Level", hours: "Duration (hours)",
    active: "Current alerts", withdraw: "Withdraw", from: "Organization",
    alert_published: "Alert published", alert_withdrawn: "Alert withdrawn",
    status: {
      alert_published: "Alert published to the organization's members.",
      alert_withdrawn: "Alert withdrawn.",
      alert_invalid: "Alert refused: check the title (at most 120 characters), the message (at most 1000) and the duration (1 to 720 hours).",
      alert_too_many: "Too many current alerts: withdraw some before publishing more.",
    },
  },
};

function escape(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
}

function day(ms) {
  return new Date(Number(ms)).toISOString().slice(0, 16).replace("T", " ") + " UTC";
}

/** Validates admin input. Returns the clean alert or null. */
export function parseAlert(params) {
  const severity = params.get("severity") ?? "info";
  const title = (params.get("title") ?? "").trim();
  const body = (params.get("body") ?? "").replace(/\r\n?/g, "\n").trim();
  const hoursText = params.get("hours") ?? String(ALERT_LIMITS.defaultHours);
  const hours = /^\d{1,3}$/.test(hoursText) ? Number(hoursText) : NaN;
  if (!SEVERITIES.has(severity)) return null;
  if (!title || title.length > ALERT_LIMITS.title || /[\u0000-\u001f\u007f]/.test(title)) return null;
  if (!body || body.length > ALERT_LIMITS.body || /[\u0000-\u0009\u000b-\u001f\u007f]/.test(body)) return null;
  if (!Number.isInteger(hours) || hours < 1 || hours > ALERT_LIMITS.maxHours) return null;
  return { severity, title, body, hours };
}

/** Active alerts visible to the signed-in user: every active organization where they hold an active membership. */
export async function memberAlerts(env, user) {
  const result = await env.DB.prepare(
    "SELECT a.id, a.organization_id, o.name AS organization, a.severity, a.title, a.body, a.created_at, a.expires_at " +
    "FROM org_alerts a JOIN organizations o ON o.id = a.organization_id " +
    "JOIN memberships m ON m.organization_id = a.organization_id " +
    "WHERE m.issuer = ? AND m.subject = ? AND m.revoked_at IS NULL AND o.status = 'active' " +
    "AND a.withdrawn_at IS NULL AND a.expires_at > ? " +
    "ORDER BY CASE a.severity WHEN 'urgent' THEN 0 ELSE 1 END, a.created_at DESC LIMIT 50"
  ).bind(user.issuer, user.subject, Date.now()).all();
  return result.results;
}

export async function activeAlerts(env, organizationId) {
  const result = await env.DB.prepare(
    "SELECT id, severity, title, expires_at FROM org_alerts WHERE organization_id = ? AND withdrawn_at IS NULL AND expires_at > ? " +
    "ORDER BY created_at DESC LIMIT " + ALERT_LIMITS.maxActive
  ).bind(organizationId, Date.now()).all();
  return result.results;
}

/** Caller has already verified the user is an active org_admin of organizationId. */
export async function publishAlert(env, user, organizationId, params) {
  const alert = parseAlert(params);
  if (!alert) return { code: "alert_invalid" };
  const now = Date.now();
  const active = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM org_alerts WHERE organization_id = ? AND withdrawn_at IS NULL AND expires_at > ?"
  ).bind(organizationId, now).first();
  if (Number(active.n) >= ALERT_LIMITS.maxActive) return { code: "alert_too_many" };
  const id = crypto.randomUUID();
  await env.DB.prepare(
    "INSERT INTO org_alerts (id, organization_id, severity, title, body, created_by_issuer, created_by_subject, created_at, expires_at) " +
    "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
  ).bind(id, organizationId, alert.severity, alert.title, alert.body, user.issuer, user.subject, now, now + alert.hours * 3_600_000).run();
  return { code: "alert_published", target: alert.severity + " · " + alert.title.slice(0, 60) };
}

export async function withdrawAlert(env, organizationId, alertId) {
  const row = await env.DB.prepare(
    "UPDATE org_alerts SET withdrawn_at = ? WHERE id = ? AND organization_id = ? AND withdrawn_at IS NULL RETURNING severity, title"
  ).bind(Date.now(), alertId, organizationId).first();
  if (!row) return { code: "not_found" };
  return { code: "alert_withdrawn", target: row.severity + " · " + row.title.slice(0, 60) };
}

export function renderMemberAlerts(locale, alerts) {
  if (!alerts) return "";
  const c = alertWords[locale];
  const items = alerts.map((a) =>
    `<li class="alert ${a.severity === "urgent" ? "urgent" : ""}"><strong>${escape(c[a.severity])} · ${escape(a.title)}</strong>` +
    `<p class="body">${escape(a.body)}</p><small>${c.from} : ${escape(a.organization)} · ${c.until} ${day(a.expires_at)}</small></li>`
  ).join("");
  return `<section><h2>${c.alerts}</h2>${items ? `<ul class="alerts">${items}</ul>` : `<p>${c.noAlerts}</p>`}</section>`;
}

export function renderAlertAdmin(locale, alerts, basePath, actionLabel) {
  const c = alertWords[locale];
  const rows = alerts.map((a) =>
    `<tr><td>${escape(c[a.severity])}</td><td>${escape(a.title)}</td><td>${day(a.expires_at)}</td>` +
    `<td><form method="post" action="${basePath}/alerts/${escape(a.id)}/withdraw?lang=${locale}"><button>${c.withdraw}</button></form></td></tr>`
  ).join("");
  return `<h3>${c.active}</h3>` + (rows
    ? `<div class="table"><table><thead><tr><th>${c.severity}</th><th>${c.title}</th><th>${c.until}</th><th>${actionLabel}</th></tr></thead><tbody>${rows}</tbody></table></div>`
    : `<p>${c.noAlerts}</p>`) +
    `<h3>${c.publish}</h3><form method="post" action="${basePath}/alerts?lang=${locale}" class="stack">` +
    `<label>${c.severity} <select name="severity"><option value="info">${c.info}</option><option value="urgent">${c.urgent}</option></select></label>` +
    `<label>${c.title} <input name="title" required maxlength="${ALERT_LIMITS.title}"></label>` +
    `<label>${c.body} <textarea name="body" required maxlength="${ALERT_LIMITS.body}" rows="4"></textarea></label>` +
    `<label>${c.hours} <input name="hours" type="number" min="1" max="${ALERT_LIMITS.maxHours}" value="${ALERT_LIMITS.defaultHours}"></label>` +
    `<button>${c.publish}</button></form>`;
}
