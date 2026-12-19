import assert from "node:assert/strict";
import { test } from "node:test";
import { createHash } from "node:crypto";
import app from "../worker/index.js";
import { openDatabase } from "../scripts/sqlite.mjs";
import { parseAlert } from "../worker/org-alerts.js";

const origin = "https://crypt4.example.test";
const issuer = "https://identity.example.test";

function setup() {
  const db = openDatabase(":memory:");
  const tokens = {};
  for (const who of ["boss", "staff", "stranger", "otherboss"]) {
    tokens[who] = createHash("sha256").update("t-" + who).digest("hex");
    db.prepare("INSERT INTO workspace_sessions VALUES (?, ?, ?, ?)")
      .bind(createHash("sha256").update(tokens[who]).digest("hex"), issuer, who, Date.now() + 3600000).run();
  }
  db.prepare("INSERT INTO organizations (id, name, status) VALUES ('acme', 'Acme Inc', 'active')").bind().run();
  db.prepare("INSERT INTO organizations (id, name, status) VALUES ('other', 'Other Co', 'active')").bind().run();
  db.prepare("INSERT INTO memberships (organization_id, issuer, subject, role) VALUES ('acme', ?, 'boss', 'org_admin')").bind(issuer).run();
  db.prepare("INSERT INTO memberships (organization_id, issuer, subject, role) VALUES ('acme', ?, 'staff', 'member')").bind(issuer).run();
  db.prepare("INSERT INTO memberships (organization_id, issuer, subject, role) VALUES ('other', ?, 'otherboss', 'org_admin')").bind(issuer).run();
  const env = { DB: db, CRYPT4_AUTH_ORIGIN: origin, TAKATAK_ISSUER: issuer, TAKATAK_CLIENT_ID: "crypt4" };
  const call = (who, path, init = {}) => app.fetch(new Request(origin + path, {
    ...init, headers: { cookie: "__Host-crypt4_session=" + tokens[who], ...init.headers },
  }), env);
  const post = (who, path, body = {}, headers = {}) => call(who, path, {
    method: "POST", headers: { origin, "content-type": "application/x-www-form-urlencoded", ...headers },
    body: new URLSearchParams(body).toString(),
  });
  return { db, call, post };
}

const alert = { severity: "urgent", title: "Coupure <b>réseau</b>", body: "Étage 3 hors ligne.\nUtilisez le Wi-Fi invité.", hours: "4" };

test("alert input is validated strictly", () => {
  const p = (o) => parseAlert(new URLSearchParams(o));
  assert.deepEqual(p(alert), { severity: "urgent", title: "Coupure <b>réseau</b>", body: "Étage 3 hors ligne.\nUtilisez le Wi-Fi invité.", hours: 4 });
  const { hours: _omitted, ...noHours } = alert;
  assert.equal(p(noHours).hours, 72);
  assert.equal(p({ ...alert, body: "a\r\nb" }).body, "a\nb");
  for (const bad of [
    { severity: "critical" }, { title: "" }, { title: "x".repeat(121) }, { title: "a\nb" },
    { body: "" }, { body: "x".repeat(1001) }, { body: "a\u0007b" }, { hours: "0" }, { hours: "721" }, { hours: "1.5" }, { hours: "abc" },
  ]) assert.equal(p({ ...alert, ...bad }), null, JSON.stringify(bad));
});

test("an org admin publishes an alert; members see it escaped, urgent first; outsiders never do", async (t) => {
  const { db, call, post } = setup();
  t.after(() => db.close());
  const info = await post("boss", "/v1/org/acme/alerts", { severity: "info", title: "Rappel", body: "Mise à jour vendredi." });
  assert.equal(info.headers.get("location"), "/espace/?admin=alert_published");
  const urgent = await post("boss", "/v1/org/acme/alerts", alert);
  assert.equal(urgent.status, 303);

  const api = await (await call("staff", "/v1/session/alerts")).json();
  assert.deepEqual(api.alerts.map((a) => a.severity), ["urgent", "info"]);
  assert.equal(api.alerts[0].organization, "Acme Inc");

  const page = await (await call("staff", "/espace/")).text();
  assert.match(page, /Alertes de l’organisation/);
  assert.match(page, /Coupure &lt;b&gt;réseau&lt;\/b&gt;/);
  assert.doesNotMatch(page, /<b>réseau<\/b>/);
  assert.ok(page.indexOf("Coupure") < page.indexOf("Rappel"), "urgent alert listed first");

  assert.deepEqual((await (await call("stranger", "/v1/session/alerts")).json()).alerts, []);
  assert.deepEqual((await (await call("otherboss", "/v1/session/alerts")).json()).alerts, []);
  assert.equal((await call("stranger", "/v1/session/alerts", { headers: { cookie: "" } })).status, 401);

  const log = db.prepare("SELECT action FROM org_audit WHERE organization_id = 'acme' ORDER BY created_at").bind().all().results.map((r) => r.action);
  assert.deepEqual(log, ["alert_published", "alert_published"]);
});

test("withdrawn, expired and suspended-organization alerts disappear; admins of other orgs cannot act", async (t) => {
  const { db, call, post } = setup();
  t.after(() => db.close());
  await post("boss", "/v1/org/acme/alerts", alert);
  const id = db.prepare("SELECT id FROM org_alerts").bind().first().id;

  assert.equal((await post("otherboss", "/v1/org/acme/alerts/" + id + "/withdraw")).status, 404);
  assert.equal((await post("otherboss", "/v1/org/other/alerts/" + id + "/withdraw")).headers.get("location"), "/espace/?admin=not_found");
  assert.equal((await post("staff", "/v1/org/acme/alerts", alert)).status, 404);
  assert.equal((await post("boss", "/v1/org/acme/alerts", alert, { origin: "https://evil.example" })).status, 403);

  const withdrawn = await post("boss", "/v1/org/acme/alerts/" + id + "/withdraw");
  assert.equal(withdrawn.headers.get("location"), "/espace/?admin=alert_withdrawn");
  assert.deepEqual((await (await call("staff", "/v1/session/alerts")).json()).alerts, []);
  assert.equal((await post("boss", "/v1/org/acme/alerts/" + id + "/withdraw")).headers.get("location"), "/espace/?admin=not_found");

  await post("boss", "/v1/org/acme/alerts", alert);
  db.prepare("UPDATE org_alerts SET expires_at = ? WHERE withdrawn_at IS NULL").bind(Date.now() - 1).run();
  assert.deepEqual((await (await call("staff", "/v1/session/alerts")).json()).alerts, []);

  await post("boss", "/v1/org/acme/alerts", alert);
  db.prepare("UPDATE organizations SET status = 'suspended' WHERE id = 'acme'").bind().run();
  assert.deepEqual((await (await call("staff", "/v1/session/alerts")).json()).alerts, []);
});

test("invalid alerts are refused and at most 20 can be active at once", async (t) => {
  const { db, post } = setup();
  t.after(() => db.close());
  assert.equal((await post("boss", "/v1/org/acme/alerts", { ...alert, hours: "9999" })).headers.get("location"), "/espace/?admin=alert_invalid");
  for (let i = 0; i < 20; i++) await post("boss", "/v1/org/acme/alerts", { ...alert, title: "A" + i });
  assert.equal((await post("boss", "/v1/org/acme/alerts", alert)).headers.get("location"), "/espace/?admin=alert_too_many");
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM org_alerts").bind().first().n, 20);
  const page = await (await (await import("../worker/index.js")).default.fetch(new Request(origin + "/espace/?admin=alert_too_many", {
    headers: { cookie: "__Host-crypt4_session=" + createHash("sha256").update("t-boss").digest("hex") },
  }), { DB: db, CRYPT4_AUTH_ORIGIN: origin, TAKATAK_ISSUER: issuer, TAKATAK_CLIENT_ID: "crypt4" })).text();
  assert.match(page, /Trop d’alertes en cours/);
  assert.match(page, /Publier une alerte/);
});

test("migration 0005 keeps existing audit rows when upgrading a v5 SQLite database", async () => {
  const { DatabaseSync } = await import("node:sqlite");
  const { readFileSync, rmSync } = await import("node:fs");
  const file = "/tmp/crypt4-upgrade-" + process.pid + ".sqlite";
  rmSync(file, { force: true });
  const raw = new DatabaseSync(file);
  for (const f of ["0000_intake", "0001_workspace", "0002_commerce", "0003_intake_rate_limit", "0004_org_admin"]) {
    raw.exec(readFileSync(new URL("../drizzle/" + f + ".sql", import.meta.url), "utf8"));
  }
  raw.exec("PRAGMA user_version = 5; INSERT INTO organizations VALUES ('acme', 'Acme', 'active'); " +
    "INSERT INTO org_audit VALUES ('e1', 'acme', 'i', 's', 'member_revoked', 'member · x', 1)");
  raw.close();
  const db = openDatabase(file);
  try {
    assert.equal(db.prepare("SELECT action FROM org_audit WHERE id = 'e1'").bind().first().action, "member_revoked");
    db.prepare("INSERT INTO org_audit VALUES ('e2', 'acme', 'i', 's', 'alert_published', 't', 2)").bind().run();
    assert.throws(() => db.prepare("INSERT INTO org_audit VALUES ('e3', 'acme', 'i', 's', 'bogus', 't', 3)").bind().run(), /CHECK/);
  } finally {
    db.close();
    rmSync(file, { force: true });
    rmSync(file + "-wal", { force: true });
    rmSync(file + "-shm", { force: true });
  }
});
