// PostgreSQL integration tests. They run when CRYPT4_TEST_DATABASE_URL points at a
// disposable database (CI provides a postgres:16 service). The public schema of
// that database is dropped and recreated: never point this at real data.
import assert from "node:assert/strict";
import { before, test } from "node:test";
import { createHash, randomUUID } from "node:crypto";
import app from "../worker/index.js";
import { openPostgres } from "../scripts/postgres.mjs";

const url = process.env.CRYPT4_TEST_DATABASE_URL;
// In GitHub Actions the database is mandatory, so a missing URL fails instead of skipping.
const skip = url || process.env.GITHUB_ACTIONS ? false : "CRYPT4_TEST_DATABASE_URL is not set";
const origin = "https://crypt4.example.test";
const issuer = "https://identity.example.test";

async function reset() {
  const admin = await openPostgres(url, { migrate: false });
  try {
    await admin.prepare("DROP SCHEMA public CASCADE").run();
    await admin.prepare("CREATE SCHEMA public").run();
  } finally {
    await admin.close();
  }
}

async function fresh(t) {
  await reset();
  const db = await openPostgres(url);
  t.after(() => db.close());
  return db;
}

before(async () => { if (url) await reset(); });

test("migrations apply once under concurrent start and refuse a newer schema", { skip }, async (t) => {
  await reset();
  const openings = await Promise.all([openPostgres(url), openPostgres(url), openPostgres(url)]);
  t.after(() => Promise.all(openings.map((db) => db.close())));
  const db = openings[0];
  const { results } = await db.prepare("SELECT version, name FROM crypt4_schema_migrations ORDER BY version").all();
  assert.deepEqual(results, [
    { version: 1, name: "0000_intake.sql" }, { version: 2, name: "0001_workspace.sql" },
    { version: 3, name: "0002_commerce.sql" }, { version: 4, name: "0003_intake_rate_limit.sql" },
    { version: 5, name: "0004_org_admin.sql" }, { version: 6, name: "0005_org_alerts.sql" },
  ]);
  const column = await db.prepare(
    "SELECT data_type FROM information_schema.columns WHERE table_name = 'workspace_sessions' AND column_name = 'expires_at'"
  ).first();
  assert.equal(column.data_type, "bigint");
  assert.equal((await app.fetch(new Request(origin + "/readyz"), { DB: db })).status, 200);
  await db.prepare("INSERT INTO crypt4_schema_migrations (version, name) VALUES (99, 'future.sql')").run();
  await assert.rejects(openPostgres(url), /newer than the application/);
});

test("concurrent intake submissions with one idempotency key store one request", { skip }, async (t) => {
  const db = await fresh(t);
  const payload = {
    kind: "demo", organization: "Équipe Exemple", email: "demo@example.test",
    locale: "fr", accepted: true, notice: "2026-12-04",
  };
  const send = (key, body = payload) => app.fetch(new Request(origin + "/v1/public/demo-requests", {
    method: "POST",
    headers: { origin, "content-type": "application/json", "idempotency-key": key },
    body: JSON.stringify(body),
  }), { DB: db, INTAKE_ENABLED: "true" });
  const key = randomUUID();
  const responses = await Promise.all(Array.from({ length: 20 }, () => send(key)));
  const statuses = responses.map((r) => r.status).sort();
  assert.equal(statuses.filter((s) => s === 202).length, 1);
  assert.equal(statuses.filter((s) => s === 200).length, 19);
  const receipts = new Set(await Promise.all(responses.map(async (r) => (await r.json()).receipt)));
  assert.equal(receipts.size, 1);
  const count = await db.prepare("SELECT COUNT(*) AS n FROM intake WHERE request_key = ?").bind(key).first();
  assert.equal(count.n, 1);
  const stored = await db.prepare("SELECT status, created_at FROM intake WHERE request_key = ?").bind(key).first();
  assert.equal(stored.status, "received");
  assert.equal(typeof stored.created_at, "number");
  assert.equal((await send(key, { ...payload, organization: "Autre" })).status, 409);
});

test("a login state can be consumed once, and never after expiry", { skip }, async (t) => {
  const db = await fresh(t);
  const now = Date.now();
  const insert = (state, expires) => db.prepare(
    "INSERT INTO login_attempts (state_hash, issuer, client_id, verifier, nonce, locale, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).bind(state, issuer, "crypt4", "verifier", "nonce", "en", expires).run();
  // Same statement as worker/identity.js callback().
  const consume = (state) => db.prepare(
    "DELETE FROM login_attempts WHERE state_hash = ? AND issuer = ? AND client_id = ? AND expires_at > ? RETURNING verifier, nonce, locale"
  ).bind(state, issuer, "crypt4", Date.now()).first();
  await insert("live", now + 60_000);
  await insert("stale", now - 1);
  const results = await Promise.all(Array.from({ length: 10 }, () => consume("live")));
  assert.equal(results.filter(Boolean).length, 1);
  assert.deepEqual(results.find(Boolean), { verifier: "verifier", nonce: "nonce", locale: "en" });
  assert.equal(await consume("stale"), null);
  await db.prepare("DELETE FROM login_attempts WHERE expires_at <= ?").bind(Date.now()).run();
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM login_attempts").first()).n, 0);
});

test("session summary, expiry and revocation behave identically on PostgreSQL", { skip }, async (t) => {
  const db = await fresh(t);
  const env = { DB: db, CRYPT4_AUTH_ORIGIN: origin, TAKATAK_ISSUER: issuer, TAKATAK_CLIENT_ID: "crypt4" };
  const tokens = ["a", "b", "c", "d", "e"].map((n) => n.repeat(64));
  const hashes = tokens.map((token) => createHash("sha256").update(token).digest("hex"));
  for (let i = 0; i < tokens.length; i++) {
    await db.prepare("INSERT INTO workspace_sessions VALUES (?, ?, ?, ?)").bind(
      hashes[i], i === 3 ? "https://other.example.test" : issuer,
      i === 2 ? "bob" : "alice", Date.now() + (i === 4 ? -1000 : 60000),
    ).run();
  }
  const call = (path, options = {}, token = tokens[0]) => app.fetch(new Request(origin + path, {
    ...options, headers: { cookie: "__Host-crypt4_session=" + token, ...options.headers },
  }), env);
  assert.deepEqual(await (await call("/v1/session/summary")).json(), { active: 2 });
  assert.equal((await call("/v1/session/summary", {}, tokens[4])).status, 401);
  assert.equal((await call("/v1/session/summary", {}, tokens[3])).status, 401);
  const revoke = await call("/v1/session/revoke-others?lang=en", { method: "POST", headers: { origin } });
  assert.equal(revoke.status, 303);
  assert.deepEqual(await (await call("/v1/session/summary")).json(), { active: 1 });
  assert.equal((await call("/v1/session/context", {}, tokens[1])).status, 401);
  assert.equal((await call("/v1/session/context", {}, tokens[2])).status, 200);
  assert.ok(await db.prepare("SELECT 1 AS present FROM workspace_sessions WHERE token_hash = ?").bind(hashes[3]).first());
  const logout = await call("/auth/logout?lang=en", { method: "POST", headers: { origin } });
  assert.ok(logout.status >= 300 && logout.status < 400);
  assert.equal(await db.prepare("SELECT 1 AS present FROM workspace_sessions WHERE token_hash = ?").bind(hashes[0]).first(), null);
  assert.equal((await call("/v1/session/summary")).status, 401);
});

test("intake rate limit counts distinct keys per client on PostgreSQL, including under concurrency", { skip }, async (t) => {
  const db = await fresh(t);
  const payload = {
    kind: "partner", organization: "Exemple Inc.", email: "demo@example.test",
    locale: "en", accepted: true, notice: "2026-12-04",
  };
  const send = (key, address = "198.51.100.20") => app.fetch(new Request(origin + "/v1/public/demo-requests", {
    method: "POST",
    headers: { origin, "content-type": "application/json", "idempotency-key": key, "x-crypt4-client-ip": address },
    body: JSON.stringify(payload),
  }), { DB: db, INTAKE_ENABLED: "true", INTAKE_RATE_MAX: "3", INTAKE_RATE_WINDOW_SECONDS: "60" });
  const keys = Array.from({ length: 8 }, () => randomUUID());
  const statuses = (await Promise.all(keys.map((key) => send(key)))).map((r) => r.status);
  assert.ok(statuses.filter((s) => s === 202).length <= 3);
  assert.equal(statuses.filter((s) => s === 202).length + statuses.filter((s) => s === 429).length, 8);
  const accepted = (await db.prepare("SELECT COUNT(*) AS n FROM intake").first()).n;
  assert.equal(accepted, statuses.filter((s) => s === 202).length);
  assert.equal((await send(randomUUID(), "203.0.113.50")).status, 202);
});

test("org admin console: single-use invitation and last-admin guard hold under concurrency on PostgreSQL", { skip }, async (t) => {
  const db = await fresh(t);
  const env = { DB: db, CRYPT4_AUTH_ORIGIN: origin, TAKATAK_ISSUER: issuer, TAKATAK_CLIENT_ID: "crypt4" };
  const tokens = {};
  for (const who of ["admin1", "admin2", "guest1", "guest2", "guest3"]) {
    tokens[who] = createHash("sha256").update(who).digest("hex");
    await db.prepare("INSERT INTO workspace_sessions VALUES (?, ?, ?, ?)")
      .bind(createHash("sha256").update(tokens[who]).digest("hex"), issuer, who, Date.now() + 60000).run();
  }
  await db.prepare("INSERT INTO organizations (id, name, status) VALUES ('acme', 'Acme', 'active')").run();
  for (const who of ["admin1", "admin2"]) {
    await db.prepare("INSERT INTO memberships (organization_id, issuer, subject, role) VALUES ('acme', ?, ?, 'org_admin')").bind(issuer, who).run();
  }
  const post = (who, path, body) => app.fetch(new Request(origin + path, {
    method: "POST",
    headers: { origin, cookie: "__Host-crypt4_session=" + tokens[who], "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(body).toString(),
  }), env);
  const created = await post("admin1", "/v1/org/acme/invitations", { role: "member" });
  assert.equal(created.status, 200);
  const code = (await created.text()).match(/invitation=([a-f0-9]{64})/)[1];
  const redeemed = await Promise.all(["guest1", "guest2", "guest3"].map((who) => post(who, "/v1/invitations/redeem", { code })));
  const joined = redeemed.filter((r) => r.headers.get("location") === "/espace/?joined=1").length;
  assert.equal(joined, 1);
  const members = await db.prepare("SELECT COUNT(*) AS n FROM memberships WHERE organization_id = 'acme' AND role = 'member' AND revoked_at IS NULL").first();
  assert.equal(members.n, 1);
  const revocations = await Promise.all([
    post("admin1", "/v1/org/acme/members/revoke", { issuer, subject: "admin2" }),
    post("admin2", "/v1/org/acme/members/revoke", { issuer, subject: "admin1" }),
  ]);
  // Either both race (the guard and its re-check keep one admin) or one commits
  // first and the other actor is no longer an admin (404).
  assert.ok(revocations.every((r) => r.status === 303 || r.status === 404));
  const admins = await db.prepare("SELECT COUNT(*) AS n FROM memberships WHERE organization_id = 'acme' AND role = 'org_admin' AND revoked_at IS NULL").first();
  assert.ok(admins.n >= 1, "an organization must keep at least one administrator");
});

test("organization alerts on PostgreSQL: audit constraint widened, members see, outsiders do not", { skip }, async (t) => {
  const db = await fresh(t);
  const env = { DB: db, CRYPT4_AUTH_ORIGIN: origin, TAKATAK_ISSUER: issuer, TAKATAK_CLIENT_ID: "crypt4" };
  const tokens = {};
  for (const who of ["boss", "staff", "stranger"]) {
    tokens[who] = createHash("sha256").update("alert-" + who).digest("hex");
    await db.prepare("INSERT INTO workspace_sessions VALUES (?, ?, ?, ?)")
      .bind(createHash("sha256").update(tokens[who]).digest("hex"), issuer, who, Date.now() + 60000).run();
  }
  await db.prepare("INSERT INTO organizations (id, name, status) VALUES ('acme', 'Acme', 'active')").run();
  await db.prepare("INSERT INTO memberships (organization_id, issuer, subject, role) VALUES ('acme', ?, 'boss', 'org_admin')").bind(issuer).run();
  await db.prepare("INSERT INTO memberships (organization_id, issuer, subject, role) VALUES ('acme', ?, 'staff', 'member')").bind(issuer).run();
  const call = (who, path, init = {}) => app.fetch(new Request(origin + path, {
    ...init, headers: { cookie: "__Host-crypt4_session=" + tokens[who], ...init.headers },
  }), env);
  const published = await call("boss", "/v1/org/acme/alerts", {
    method: "POST", headers: { origin, "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ severity: "urgent", title: "Panne réseau", body: "Ligne 2\nhors service", hours: "2" }).toString(),
  });
  assert.equal(published.headers.get("location"), "/espace/?admin=alert_published");
  const seen = await (await call("staff", "/v1/session/alerts")).json();
  assert.equal(seen.alerts.length, 1);
  assert.equal(seen.alerts[0].severity, "urgent");
  assert.equal(typeof seen.alerts[0].expires_at, "number");
  assert.deepEqual((await (await call("stranger", "/v1/session/alerts")).json()).alerts, []);
  const audit = await db.prepare("SELECT action FROM org_audit WHERE organization_id = 'acme'").all();
  assert.deepEqual(audit.results.map((r) => r.action), ["alert_published"]);
  await assert.rejects(
    db.prepare("INSERT INTO org_audit VALUES ('x', 'acme', 'i', 's', 'not_an_action', 't', 1)").run(),
    /org_audit_action_check/,
  );
});
