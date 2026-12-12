// Self-service administration for organization administrators (role org_admin):
// single-use invitations, member revocation and a per-organization audit log.
//
// Guards, all enforced in SQL so a stale page cannot bypass them:
// - only an active org_admin of an active organization can act on it;
// - an invitation is redeemable once, before expiry, unless revoked;
// - redeeming never downgrades an existing active administrator;
// - an administrator cannot revoke themselves, and the last active
//   administrator of an organization cannot be revoked.
import { randomSecret, sha256Hex } from "./identity.js";
import { activeAlerts, alertWords, publishAlert, renderAlertAdmin, withdrawAlert } from "./org-alerts.js";
import { qrSvg } from "./qr.js";

export const INVITATION_DAYS = 7;
const MAX_PENDING = 50;
const ROLES = new Set(["member", "org_admin"]);

const adminWordsBase = {
  fr: {
    admin: "Administration de l’organisation", members: "Membres", subject: "Identifiant TAKATAK", role: "Rôle",
    revoke: "Retirer l’accès", you: "vous", invitations: "Invitations en attente", expires: "Expire le",
    noInvitations: "Aucune invitation en attente.", invite: "Créer une invitation", inviteMember: "Membre",
    inviteAdmin: "Administrateur", audit: "Journal d’activité", noAudit: "Aucune activité enregistrée.",
    when: "Date", what: "Action", target: "Cible",
    invitation_created: "Invitation créée", invitation_revoked: "Invitation annulée",
    invitation_redeemed: "Invitation acceptée", member_revoked: "Accès retiré",
    cancel: "Annuler",
    linkTitle: "Lien d’invitation", linkIntro: "Transmettez ce lien à la personne invitée par un canal de confiance. Il ne sera plus affiché : copiez-le maintenant. Il sert une seule fois et expire le",
    back: "Retour à l’espace",
    qrLabel: "Code QR de l’invitation", qrCaption: "La personne invitée peut aussi balayer ce code avec son téléphone. Même usage unique, même expiration.",
    join: "Rejoindre une organisation", code: "Code d’invitation", accept: "Accepter l’invitation",
    joinSignIn: "Connectez-vous avec TAKATAK, puis rouvrez votre lien d’invitation.",
    joined: "Invitation acceptée : votre accès à l’organisation est actif.",
    status: {
      invitation_invalid: "Cette invitation est invalide, expirée, annulée ou déjà utilisée.",
      invitation_created: "Invitation créée.", invitation_revoked: "Invitation annulée.",
      member_revoked: "Accès retiré.", self: "Vous ne pouvez pas retirer votre propre accès.",
      last_admin: "Impossible de retirer le dernier administrateur de l’organisation.",
      too_many: "Trop d’invitations en attente : annulez-en avant d’en créer d’autres.",
      not_found: "Élément introuvable ou déjà traité.",
    },
  },
  en: {
    admin: "Organization administration", members: "Members", subject: "TAKATAK identifier", role: "Role",
    revoke: "Remove access", you: "you", invitations: "Pending invitations", expires: "Expires",
    noInvitations: "No pending invitations.", invite: "Create an invitation", inviteMember: "Member",
    inviteAdmin: "Administrator", audit: "Activity log", noAudit: "No recorded activity.",
    when: "Date", what: "Action", target: "Target",
    invitation_created: "Invitation created", invitation_revoked: "Invitation cancelled",
    invitation_redeemed: "Invitation accepted", member_revoked: "Access removed",
    cancel: "Cancel",
    linkTitle: "Invitation link", linkIntro: "Send this link to the invited person through a trusted channel. It will not be shown again: copy it now. It works once and expires on",
    back: "Back to the workspace",
    qrLabel: "Invitation QR code", qrCaption: "The invited person can also scan this code with their phone. Same single use, same expiry.",
    join: "Join an organization", code: "Invitation code", accept: "Accept invitation",
    joinSignIn: "Sign in with TAKATAK, then open your invitation link again.",
    joined: "Invitation accepted: your access to the organization is active.",
    status: {
      invitation_invalid: "This invitation is invalid, expired, cancelled or already used.",
      invitation_created: "Invitation created.", invitation_revoked: "Invitation cancelled.",
      member_revoked: "Access removed.", self: "You cannot remove your own access.",
      last_admin: "The organization's last administrator cannot be removed.",
      too_many: "Too many pending invitations: cancel some before creating more.",
      not_found: "Item not found or already handled.",
    },
  },
};

// Alert labels and status messages live with the alert module; merged here so
// the workspace notice and the activity log can render them.
export const adminWords = Object.fromEntries(Object.entries(adminWordsBase).map(([locale, words]) => [locale, {
  ...words,
  alert_published: alertWords[locale].alert_published,
  alert_withdrawn: alertWords[locale].alert_withdrawn,
  status: { ...words.status, ...alertWords[locale].status },
}]));

const adminGuard =
  "EXISTS (SELECT 1 FROM memberships am JOIN organizations ao ON ao.id = am.organization_id " +
  "WHERE am.organization_id = ? AND am.issuer = ? AND am.subject = ? AND am.role = 'org_admin' " +
  "AND am.revoked_at IS NULL AND ao.status = 'active')";

async function isAdmin(env, user, organizationId) {
  const row = await env.DB.prepare("SELECT 1 AS ok WHERE " + adminGuard)
    .bind(organizationId, user.issuer, user.subject).first();
  return Boolean(row);
}

async function audit(env, organizationId, user, action, target) {
  await env.DB.prepare(
    "INSERT INTO org_audit (id, organization_id, actor_issuer, actor_subject, action, target, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).bind(crypto.randomUUID(), organizationId, user.issuer, user.subject, action, target, Date.now()).run();
}

export async function adminPanels(env, user) {
  const now = Date.now();
  const orgs = (await env.DB.prepare(
    "SELECT o.id, o.name FROM memberships m JOIN organizations o ON o.id = m.organization_id " +
    "WHERE m.issuer = ? AND m.subject = ? AND m.role = 'org_admin' AND m.revoked_at IS NULL AND o.status = 'active' ORDER BY o.name, o.id"
  ).bind(user.issuer, user.subject).all()).results;
  const panels = [];
  for (const org of orgs) {
    const members = (await env.DB.prepare(
      "SELECT issuer, subject, role FROM memberships WHERE organization_id = ? AND revoked_at IS NULL ORDER BY role DESC, subject"
    ).bind(org.id).all()).results;
    const invitations = (await env.DB.prepare(
      "SELECT token_hash, role, expires_at FROM invitations WHERE organization_id = ? AND redeemed_at IS NULL " +
      "AND revoked_at IS NULL AND expires_at > ? ORDER BY created_at DESC LIMIT " + MAX_PENDING
    ).bind(org.id, now).all()).results;
    const events = (await env.DB.prepare(
      "SELECT action, target, created_at FROM org_audit WHERE organization_id = ? ORDER BY created_at DESC LIMIT 20"
    ).bind(org.id).all()).results;
    const alerts = await activeAlerts(env, org.id);
    panels.push({ ...org, members, invitations, events, alerts });
  }
  return panels;
}

function escape(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
}

function day(ms) {
  return new Date(Number(ms)).toISOString().slice(0, 10);
}

function orgPath(id) {
  return "/v1/org/" + encodeURIComponent(id);
}

export function renderAdmin(locale, panels, user, base) {
  const c = adminWords[locale];
  return panels.map((org) => {
    const id = orgPath(org.id);
    const memberRows = org.members.map((m) => {
      const self = m.issuer === user.issuer && m.subject === user.subject;
      const action = self ? `<em>${c.you}</em>` :
        `<form method="post" action="${id}/members/revoke?lang=${locale}"><input type="hidden" name="issuer" value="${escape(m.issuer)}"><input type="hidden" name="subject" value="${escape(m.subject)}"><button>${c.revoke}</button></form>`;
      return `<tr><td>${escape(m.subject)}</td><td>${escape(base[m.role] ?? m.role)}</td><td>${action}</td></tr>`;
    }).join("");
    const inviteRows = org.invitations.map((i) =>
      `<tr><td>${escape(base[i.role] ?? i.role)}</td><td>${day(i.expires_at)}</td><td><form method="post" action="${id}/invitations/${escape(i.token_hash)}/revoke?lang=${locale}"><button>${c.cancel}</button></form></td></tr>`
    ).join("");
    const eventRows = org.events.map((e) =>
      `<tr><td>${day(e.created_at)}</td><td>${escape(c[e.action] ?? e.action)}</td><td>${escape(e.target)}</td></tr>`
    ).join("");
    return `<section><h2>${c.admin} · ${escape(org.name)}</h2>` +
      `<h3>${c.members}</h3><div class="table"><table><thead><tr><th>${c.subject}</th><th>${c.role}</th><th>${base.action}</th></tr></thead><tbody>${memberRows}</tbody></table></div>` +
      `<h3>${c.invitations}</h3>` + (inviteRows
        ? `<div class="table"><table><thead><tr><th>${c.role}</th><th>${c.expires}</th><th>${base.action}</th></tr></thead><tbody>${inviteRows}</tbody></table></div>`
        : `<p>${c.noInvitations}</p>`) +
      `<form method="post" action="${id}/invitations?lang=${locale}"><label>${c.role} <select name="role"><option value="member">${c.inviteMember}</option><option value="org_admin">${c.inviteAdmin}</option></select></label> <button>${c.invite}</button></form>` +
      renderAlertAdmin(locale, org.alerts ?? [], id, base.action) +
      `<h3>${c.audit}</h3>` + (eventRows
        ? `<div class="table"><table><thead><tr><th>${c.when}</th><th>${c.what}</th><th>${c.target}</th></tr></thead><tbody>${eventRows}</tbody></table></div>`
        : `<p>${c.noAudit}</p>`) +
      `</section>`;
  }).join("");
}

export function renderJoin(locale, signedIn, code) {
  const c = adminWords[locale];
  const valid = /^[a-f\d]{64}$/.test(code ?? "") ? code : "";
  if (!signedIn) return valid ? `<section><h2>${c.join}</h2><p>${c.joinSignIn}</p></section>` : "";
  return `<section><h2>${c.join}</h2><form method="post" action="/v1/invitations/redeem?lang=${locale}"><label>${c.code} <input name="code" required pattern="[a-f0-9]{64}" autocomplete="off" value="${valid}"></label> <button>${c.accept}</button></form></section>`;
}

async function form(request) {
  const text = await request.text();
  if (text.length > 4096) return new URLSearchParams();
  return new URLSearchParams(text);
}

// Returns { status, html? , location? } for the workspace router to turn into a response.
export async function handleAdmin(request, env, user, path, origin, selfPath, locale) {
  const c = adminWords[locale];
  const back = (code) => ({ location: selfPath + "?admin=" + code });

  if (path === "/v1/invitations/redeem") {
    const code = (await form(request)).get("code") ?? "";
    if (!/^[a-f\d]{64}$/.test(code)) return back("invitation_invalid");
    const now = Date.now();
    const invitation = await env.DB.prepare(
      "UPDATE invitations SET redeemed_at = ?, redeemed_issuer = ?, redeemed_subject = ? " +
      "WHERE token_hash = ? AND redeemed_at IS NULL AND revoked_at IS NULL AND expires_at > ? " +
      "AND EXISTS (SELECT 1 FROM organizations o WHERE o.id = invitations.organization_id AND o.status = 'active') " +
      "RETURNING organization_id, role"
    ).bind(now, user.issuer, user.subject, await sha256Hex(code), now).first();
    if (!invitation) return back("invitation_invalid");
    await env.DB.prepare(
      "INSERT INTO memberships (organization_id, issuer, subject, role, revoked_at) VALUES (?, ?, ?, ?, NULL) " +
      "ON CONFLICT (organization_id, issuer, subject) DO UPDATE SET " +
      "role = CASE WHEN memberships.revoked_at IS NULL AND memberships.role = 'org_admin' THEN 'org_admin' ELSE excluded.role END, " +
      "revoked_at = NULL"
    ).bind(invitation.organization_id, user.issuer, user.subject, invitation.role).run();
    await audit(env, invitation.organization_id, user, "invitation_redeemed", invitation.role + " · " + user.subject);
    return { location: selfPath + "?joined=1" };
  }

  const match = path.match(/^\/v1\/org\/([^/]{1,765})\/(invitations|invitations\/([a-f\d]{64})\/revoke|members\/revoke|alerts|alerts\/([a-f\d-]{36})\/withdraw)$/);
  if (!match) return { status: 404 };
  let organizationId;
  try { organizationId = decodeURIComponent(match[1]); } catch { return { status: 404 }; }
  if (!organizationId || organizationId.length > 255) return { status: 404 };
  if (!(await isAdmin(env, user, organizationId))) return { status: 404 };
  const now = Date.now();

  if (match[2] === "alerts" || match[4]) {
    const outcome = match[4]
      ? await withdrawAlert(env, organizationId, match[4])
      : await publishAlert(env, user, organizationId, await form(request));
    if (outcome.target) await audit(env, organizationId, user, outcome.code, outcome.target);
    return back(outcome.code);
  }

  if (match[2] === "invitations") {
    const role = (await form(request)).get("role") ?? "member";
    if (!ROLES.has(role)) return { status: 400 };
    const pending = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM invitations WHERE organization_id = ? AND redeemed_at IS NULL AND revoked_at IS NULL AND expires_at > ?"
    ).bind(organizationId, now).first();
    if (Number(pending.n) >= MAX_PENDING) return back("too_many");
    const token = randomSecret();
    const tokenHash = await sha256Hex(token);
    const expires = now + INVITATION_DAYS * 86_400_000;
    await env.DB.prepare(
      "INSERT INTO invitations (token_hash, organization_id, role, created_by_issuer, created_by_subject, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
    ).bind(tokenHash, organizationId, role, user.issuer, user.subject, now, expires).run();
    await audit(env, organizationId, user, "invitation_created", role + " · " + tokenHash.slice(0, 8));
    const link = origin + selfPath + "?invitation=" + token;
    return {
      status: 200,
      html: `<section><h2>${c.linkTitle}</h2><p>${c.linkIntro} ${day(expires)}.</p>` +
        `<p><input readonly size="80" value="${escape(link)}" aria-label="${c.linkTitle}"></p>` +
        `<figure class="qr">${qrSvg(link, { label: c.qrLabel })}<figcaption>${c.qrCaption}</figcaption></figure>` +
        `<p><a href="${selfPath}">${c.back}</a></p></section>`,
    };
  }

  if (match[3]) {
    const revoked = await env.DB.prepare(
      "UPDATE invitations SET revoked_at = ? WHERE token_hash = ? AND organization_id = ? AND redeemed_at IS NULL AND revoked_at IS NULL RETURNING role"
    ).bind(now, match[3], organizationId).first();
    if (!revoked) return back("not_found");
    await audit(env, organizationId, user, "invitation_revoked", revoked.role + " · " + match[3].slice(0, 8));
    return back("invitation_revoked");
  }

  const body = await form(request);
  const issuer = body.get("issuer") ?? "";
  const subject = body.get("subject") ?? "";
  if (!issuer || !subject || issuer.length > 255 || subject.length > 255) return { status: 400 };
  if (issuer === user.issuer && subject === user.subject) return back("self");
  const target = await env.DB.prepare(
    "SELECT role FROM memberships WHERE organization_id = ? AND issuer = ? AND subject = ? AND revoked_at IS NULL"
  ).bind(organizationId, issuer, subject).first();
  if (!target) return back("not_found");
  // The last-admin guard sits inside the UPDATE. Under PostgreSQL READ
  // COMMITTED two concurrent revocations of different admins could each still
  // count two, so the invariant is re-checked afterwards and the revocation is
  // undone if no active administrator remains (SQLite serializes writers).
  const removed = await env.DB.prepare(
    "UPDATE memberships SET revoked_at = ? WHERE organization_id = ? AND issuer = ? AND subject = ? AND revoked_at IS NULL " +
    "AND (role <> 'org_admin' OR (SELECT COUNT(*) FROM memberships x WHERE x.organization_id = memberships.organization_id " +
    "AND x.role = 'org_admin' AND x.revoked_at IS NULL) > 1) RETURNING role"
  ).bind(now, organizationId, issuer, subject).first();
  if (!removed) return back(target.role === "org_admin" ? "last_admin" : "not_found");
  if (removed.role === "org_admin") {
    const left = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM memberships WHERE organization_id = ? AND role = 'org_admin' AND revoked_at IS NULL"
    ).bind(organizationId).first();
    if (Number(left.n) === 0) {
      await env.DB.prepare(
        "UPDATE memberships SET revoked_at = NULL WHERE organization_id = ? AND issuer = ? AND subject = ? AND revoked_at = ?"
      ).bind(organizationId, issuer, subject, now).run();
      return back("last_admin");
    }
  }
  await audit(env, organizationId, user, "member_revoked", removed.role + " · " + subject);
  return back("member_revoked");
}
