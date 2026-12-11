import assert from "node:assert/strict";
import { test } from "node:test";
import { createHash } from "node:crypto";
import app from "../worker/index.js";
import { openDatabase } from "../scripts/sqlite.mjs";

const origin = "https://crypt4.example.test";
const issuer = "https://identity.example.test";
const DAY = 86400000;

function setup(operator) {
  const db = openDatabase(":memory:");
  const token = "a".repeat(64);
  db.prepare("INSERT INTO workspace_sessions VALUES (?, ?, ?, ?)")
    .bind(createHash("sha256").update(token).digest("hex"), issuer, "alice", Date.now() + 3600000).run();
  if (operator) db.prepare("INSERT INTO operators (issuer, subject) VALUES (?, ?)").bind(issuer, "alice").run();
  const old = Date.now() - 400 * DAY;
  db.prepare("INSERT INTO contact_requests (id, request_key, fingerprint, kind, name, email, locale, notice_version, created_at) VALUES (?,?,?,?,?,?,?,?,?)")
    .bind(crypto.randomUUID(), crypto.randomUUID(), "fp", "demo", "Old", "o@x.co", "fr", "n", old).run();
  const call = (env) => app.fetch(new Request(origin + "/v1/operator/retention/run", {
    method: "POST", headers: { origin, cookie: "__Host-crypt4_session=" + token },
  }), env);
  return { db, call };
}

const base = { CRYPT4_AUTH_ORIGIN: origin, TAKATAK_ISSUER: issuer, TAKATAK_CLIENT_ID: "crypt4" };

test("operator retention run purges when a window is configured", async (t) => {
  const { db, call } = setup(true);
  t.after(() => db.close());
  const res = await call({ ...base, DB: db, CRYPT4_RETENTION_DAYS: "365" });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.configured, true);
  assert.equal(body.deleted.contact_requests, 1);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM contact_requests").first().n, 0);
});

test("operator retention run is a no-op when unconfigured", async (t) => {
  const { db, call } = setup(true);
  t.after(() => db.close());
  const res = await call({ ...base, DB: db });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).configured, false);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM contact_requests").first().n, 1);
});

test("a non-operator cannot run retention", async (t) => {
  const { db, call } = setup(false);
  t.after(() => db.close());
  const res = await call({ ...base, DB: db, CRYPT4_RETENTION_DAYS: "365" });
  assert.equal(res.status, 404);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM contact_requests").first().n, 1);
});
