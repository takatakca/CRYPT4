import assert from "node:assert/strict";
import { test } from "node:test";
import { createHash } from "node:crypto";
import app from "../worker/index.js";
import { openDatabase } from "../scripts/sqlite.mjs";

const origin = "https://crypt4.example.test";
const issuer = "https://identity.example.test";

function setup(operator = true) {
  const db = openDatabase(":memory:");
  const token = "a".repeat(64);
  const hash = createHash("sha256").update(token).digest("hex");
  db.prepare("INSERT INTO workspace_sessions VALUES (?, ?, ?, ?)").bind(hash, issuer, "alice", Date.now() + 3600000).run();
  if (operator) db.prepare("INSERT INTO operators (issuer, subject) VALUES (?, ?)").bind(issuer, "alice").run();
  const contactId = crypto.randomUUID();
  db.prepare("INSERT INTO contact_requests (id, request_key, fingerprint, kind, name, email, phone, locale, notice_version, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(contactId, crypto.randomUUID(), "fp", "consultation", "Acme Inc", "ops@acme.test", "+1 514 555 0100", "fr", "2026-12-07", Date.now()).run();
  const privacyId = crypto.randomUUID();
  db.prepare("INSERT INTO privacy_requests (id, request_key, fingerprint, request_right, email, locale, notice_version, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(privacyId, crypto.randomUUID(), "fp", "deletion", "me@acme.test", "fr", "2026-12-07", Date.now()).run();
  const env = { DB: db, CRYPT4_AUTH_ORIGIN: origin, TAKATAK_ISSUER: issuer, TAKATAK_CLIENT_ID: "crypt4", INTAKE_ENABLED: "true" };
  const call = (path, options = {}) => app.fetch(new Request(origin + path, { ...options, headers: { cookie: "__Host-crypt4_session=" + token, ...options.headers } }), env);
  return { db, env, call, contactId, privacyId, token };
}

test("operator sees commercial and privacy requests and can advance their status", async (t) => {
  const { db, call, contactId, privacyId } = setup(true);
  t.after(() => db.close());

  const page = await (await call("/espace/")).text();
  assert.match(page, /Demandes commerciales/);
  assert.match(page, /Demandes Loi 25/);
  assert.match(page, /Acme Inc/);
  assert.match(page, /ops@acme\.test/);
  assert.match(page, /me@acme\.test/);
  assert.match(page, new RegExp("/v1/operator/contact/" + contactId + "/in_review"));
  assert.match(page, new RegExp("/v1/operator/privacy/" + privacyId + "/in_review"));

  const adv1 = await call("/v1/operator/contact/" + contactId + "/in_review", { method: "POST", headers: { origin } });
  assert.equal(adv1.status, 303);
  assert.equal(db.prepare("SELECT status FROM contact_requests WHERE id = ?").bind(contactId).first().status, "in_review");

  const adv2 = await call("/v1/operator/privacy/" + privacyId + "/in_review", { method: "POST", headers: { origin } });
  assert.equal(adv2.status, 303);
  assert.equal(db.prepare("SELECT status FROM privacy_requests WHERE id = ?").bind(privacyId).first().status, "in_review");

  const close = await call("/v1/operator/privacy/" + privacyId + "/closed", { method: "POST", headers: { origin } });
  assert.equal(close.status, 303);
  assert.equal(db.prepare("SELECT status FROM privacy_requests WHERE id = ?").bind(privacyId).first().status, "closed");

  // Invalid transition: advancing an already-closed item to in_review matches
  // no row (former 'received' != current 'closed') and is reported unavailable.
  const invalid = await call("/v1/operator/privacy/" + privacyId + "/in_review", { method: "POST", headers: { origin } });
  assert.equal(invalid.status, 404);
  assert.equal(db.prepare("SELECT status FROM privacy_requests WHERE id = ?").bind(privacyId).first().status, "closed");
});

test("a non-operator never sees the request sections nor can advance them", async (t) => {
  const { db, call, contactId } = setup(false);
  t.after(() => db.close());
  const page = await (await call("/espace/")).text();
  assert.doesNotMatch(page, /Demandes commerciales/);
  assert.doesNotMatch(page, /Acme Inc/);
  const res = await call("/v1/operator/contact/" + contactId + "/in_review", { method: "POST", headers: { origin } });
  assert.equal(res.status, 404);
  assert.equal(db.prepare("SELECT status FROM contact_requests WHERE id = ?").bind(contactId).first().status, "received");
});
