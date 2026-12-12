import assert from "node:assert/strict";
import { test } from "node:test";
import { createHash } from "node:crypto";
import app from "../worker/index.js";
import { openDatabase } from "../scripts/sqlite.mjs";

const origin = "https://crypt4.example.test";
const issuer = "https://identity.example.test";

function setup() {
  const db = openDatabase(":memory:");
  const tokens = {};
  for (const who of ["admin", "member", "guest", "outsider"]) {
    tokens[who] = createHash("sha256").update("token-" + who).digest("hex");
    db.prepare("INSERT INTO workspace_sessions VALUES (?, ?, ?, ?)")
      .bind(createHash("sha256").update(tokens[who]).digest("hex"), issuer, who, Date.now() + 3600000).run();
  }
  db.prepare("INSERT INTO organizations (id, name, status) VALUES (?, ?, 'active')").bind("acme", "Acme Inc").run();
  db.prepare("INSERT INTO organizations (id, name, status) VALUES (?, ?, 'active')").bind("other", "Other Co").run();
  db.prepare("INSERT INTO memberships (organization_id, issuer, subject, role) VALUES ('acme', ?, 'admin', 'org_admin')").bind(issuer).run();
  db.prepare("INSERT INTO memberships (organization_id, issuer, subject, role) VALUES ('acme', ?, 'member', 'member')").bind(issuer).run();
  db.prepare("INSERT INTO memberships (organization_id, issuer, subject, role) VALUES ('other', ?, 'outsider', 'org_admin')").bind(issuer).run();
  const env = { DB: db, CRYPT4_AUTH_ORIGIN: origin, TAKATAK_ISSUER: issuer, TAKATAK_CLIENT_ID: "crypt4" };
  const call = (who, path, options = {}) => app.fetch(new Request(origin + path, {
    ...options, headers: { cookie: "__Host-crypt4_session=" + tokens[who], ...options.headers },
  }), env);
  const post = (who, path, body = {}, extraHeaders = {}) => call(who, path, {
    method: "POST",
    headers: { origin, "content-type": "application/x-www-form-urlencoded", ...extraHeaders },
    body: new URLSearchParams(body).toString(),
  });
  return { db, call, post };
}

async function invite(post, who = "admin", role = "member") {
  const response = await post(who, "/v1/org/acme/invitations?lang=en", { role });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const page = await response.text();
  assert.match(page, /<figure class="qr"><svg [^>]*aria-label="Invitation QR code"/);
  const code = page.match(/\/en\/workspace\/\?invitation=([a-f0-9]{64})/)[1];
  return { code, page };
}

test("an org admin sees members, creates a single-use invitation and the guest joins once", async (t) => {
  const { db, call, post } = setup();
  t.after(() => db.close());
  const page = await (await call("admin", "/espace/")).text();
  assert.match(page, /Administration de l’organisation · Acme Inc/);
  assert.match(page, /<td>member<\/td>/);
  assert.doesNotMatch(page, /Other Co<\/h2>/);

  const { code } = await invite(post, "admin", "member");
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM invitations").bind().first().n, 1);
  assert.equal(db.prepare("SELECT token_hash FROM invitations").bind().first().token_hash,
    createHash("sha256").update(code).digest("hex"), "only the hash of the code is stored");

  const joinPage = await (await call("guest", "/espace/?invitation=" + code)).text();
  assert.match(joinPage, new RegExp('value="' + code + '"'));
  const accepted = await post("guest", "/v1/invitations/redeem", { code });
  assert.equal(accepted.status, 303);
  assert.equal(accepted.headers.get("location"), "/espace/?joined=1");
  assert.equal(db.prepare("SELECT role FROM memberships WHERE organization_id = 'acme' AND subject = 'guest' AND revoked_at IS NULL").bind().first().role, "member");

  const again = await post("outsider", "/v1/invitations/redeem", { code });
  assert.equal(again.headers.get("location"), "/espace/?admin=invitation_invalid");
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM memberships WHERE subject = 'outsider' AND organization_id = 'acme'").bind().first().n, 0);

  const log = db.prepare("SELECT action FROM org_audit WHERE organization_id = 'acme' ORDER BY created_at").bind().all().results.map((r) => r.action);
  assert.deepEqual(log, ["invitation_created", "invitation_redeemed"]);
});

test("expired and cancelled invitations cannot be redeemed; redeeming never downgrades an admin", async (t) => {
  const { db, post } = setup();
  t.after(() => db.close());
  const expired = await invite(post);
  db.prepare("UPDATE invitations SET expires_at = ?").bind(Date.now() - 1).run();
  assert.equal((await post("guest", "/v1/invitations/redeem", { code: expired.code })).headers.get("location"), "/espace/?admin=invitation_invalid");

  const cancelled = await invite(post);
  const hash = createHash("sha256").update(cancelled.code).digest("hex");
  const cancel = await post("admin", "/v1/org/acme/invitations/" + hash + "/revoke");
  assert.equal(cancel.headers.get("location"), "/espace/?admin=invitation_revoked");
  assert.equal((await post("guest", "/v1/invitations/redeem", { code: cancelled.code })).headers.get("location"), "/espace/?admin=invitation_invalid");

  const memberInvite = await invite(post, "admin", "member");
  await post("admin", "/v1/invitations/redeem", { code: memberInvite.code });
  assert.equal(db.prepare("SELECT role FROM memberships WHERE organization_id = 'acme' AND subject = 'admin'").bind().first().role, "org_admin");
});

test("revocation guards: no self-removal, members removable, a removed admin loses all rights", async (t) => {
  const { db, post } = setup();
  t.after(() => db.close());
  assert.equal((await post("admin", "/v1/org/acme/members/revoke", { issuer, subject: "admin" })).headers.get("location"), "/espace/?admin=self");

  const removed = await post("admin", "/v1/org/acme/members/revoke", { issuer, subject: "member" });
  assert.equal(removed.headers.get("location"), "/espace/?admin=member_revoked");
  assert.ok(db.prepare("SELECT revoked_at FROM memberships WHERE subject = 'member'").bind().first().revoked_at);
  assert.equal((await post("admin", "/v1/org/acme/members/revoke", { issuer, subject: "member" })).headers.get("location"), "/espace/?admin=not_found");

  // A second admin joins by invitation, then is removed: they can no longer administer.
  // (The last-admin guard only matters for concurrent revocations; see test/postgres.test.js.)
  const adminInvite = await invite(post, "admin", "org_admin");
  await post("guest", "/v1/invitations/redeem", { code: adminInvite.code });
  assert.equal(db.prepare("SELECT role FROM memberships WHERE subject = 'guest'").bind().first().role, "org_admin");
  assert.equal((await post("admin", "/v1/org/acme/members/revoke", { issuer, subject: "guest" })).headers.get("location"), "/espace/?admin=member_revoked");
  assert.equal((await post("guest", "/v1/org/acme/members/revoke", { issuer, subject: "admin" })).status, 404);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM memberships WHERE role = 'org_admin' AND organization_id = 'acme' AND revoked_at IS NULL").bind().first().n, 1);
});

test("non-admins, other organizations and cross-origin posts are refused", async (t) => {
  const { db, call, post } = setup();
  t.after(() => db.close());
  const memberPage = await (await call("member", "/espace/")).text();
  assert.doesNotMatch(memberPage, /Administration de l’organisation/);
  assert.equal((await post("member", "/v1/org/acme/invitations", { role: "member" })).status, 404);
  assert.equal((await post("outsider", "/v1/org/acme/invitations", { role: "member" })).status, 404);
  assert.equal((await post("admin", "/v1/org/acme/invitations", { role: "operator" })).status, 400);
  assert.equal((await post("admin", "/v1/org/acme/invitations", { role: "member" }, { origin: "https://evil.example" })).status, 403);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM invitations").bind().first().n, 0);
  db.prepare("UPDATE organizations SET status = 'suspended' WHERE id = 'acme'").bind().run();
  assert.equal((await post("admin", "/v1/org/acme/invitations", { role: "member" })).status, 404);
});
