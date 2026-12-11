import assert from "node:assert/strict";
import { test } from "node:test";
import { retentionDays, purgeExpired, opsRetentionAuth } from "../worker/retention.js";
import { openDatabase } from "../scripts/sqlite.mjs";

const DAY = 86400000;

function seed(db, now) {
  const old = now - 40 * DAY;
  const recent = now - 5 * DAY;
  db.prepare("INSERT INTO intake (id, request_key, fingerprint, organization, email, kind, locale, notice_version, status, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)")
    .bind(crypto.randomUUID(), crypto.randomUUID(), "fp", "Old Org", "o@x.co", "demo", "fr", "n", "received", old).run();
  db.prepare("INSERT INTO intake (id, request_key, fingerprint, organization, email, kind, locale, notice_version, status, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)")
    .bind(crypto.randomUUID(), crypto.randomUUID(), "fp", "New Org", "n@x.co", "demo", "fr", "n", "received", recent).run();
  db.prepare("INSERT INTO contact_requests (id, request_key, fingerprint, kind, name, email, locale, notice_version, created_at) VALUES (?,?,?,?,?,?,?,?,?)")
    .bind(crypto.randomUUID(), crypto.randomUUID(), "fp", "consultation", "Old", "o@x.co", "fr", "n", old).run();
  db.prepare("INSERT INTO contact_requests (id, request_key, fingerprint, kind, name, email, locale, notice_version, created_at) VALUES (?,?,?,?,?,?,?,?,?)")
    .bind(crypto.randomUUID(), crypto.randomUUID(), "fp", "consultation", "New", "n@x.co", "fr", "n", recent).run();
  db.prepare("INSERT INTO privacy_requests (id, request_key, fingerprint, request_right, email, locale, notice_version, created_at) VALUES (?,?,?,?,?,?,?,?)")
    .bind(crypto.randomUUID(), crypto.randomUUID(), "fp", "deletion", "o@x.co", "fr", "n", old).run();
}

const count = (db, t) => db.prepare("SELECT COUNT(*) AS n FROM " + t).first().n;

test("retentionDays parses and bounds the owner-set window, null when unset/invalid", () => {
  assert.equal(retentionDays({ CRYPT4_RETENTION_DAYS: "30" }), 30);
  assert.equal(retentionDays({}), null);
  assert.equal(retentionDays({ CRYPT4_RETENTION_DAYS: "" }), null);
  assert.equal(retentionDays({ CRYPT4_RETENTION_DAYS: "0" }), null);
  assert.equal(retentionDays({ CRYPT4_RETENTION_DAYS: "-5" }), null);
  assert.equal(retentionDays({ CRYPT4_RETENTION_DAYS: "9999" }), null);
  assert.equal(retentionDays({ CRYPT4_RETENTION_DAYS: "abc" }), null);
});

test("purge deletes only rows older than the window across durable tables", async () => {
  const db = openDatabase(":memory:");
  try {
    const now = Date.now();
    seed(db, now);
    const out = await purgeExpired({ DB: db, CRYPT4_RETENTION_DAYS: "30" }, now);
    assert.equal(out.configured, true);
    assert.equal(out.days, 30);
    assert.deepEqual(out.deleted, { intake: 1, contact_requests: 1, privacy_requests: 1 });
    assert.equal(count(db, "intake"), 1);
    assert.equal(count(db, "contact_requests"), 1);
    assert.equal(count(db, "privacy_requests"), 0);
  } finally {
    db.close();
  }
});

test("opsRetentionAuth: off without token, ok on exact Bearer match, denied otherwise", () => {
  assert.equal(opsRetentionAuth({}, "Bearer secret"), "off");
  assert.equal(opsRetentionAuth({ CRYPT4_OPS_TOKEN: "secret" }, "Bearer secret"), "ok");
  assert.equal(opsRetentionAuth({ CRYPT4_OPS_TOKEN: "secret" }, "Bearer wrong"), "denied");
  assert.equal(opsRetentionAuth({ CRYPT4_OPS_TOKEN: "secret" }, "Bearer secretX"), "denied");
  assert.equal(opsRetentionAuth({ CRYPT4_OPS_TOKEN: "secret" }, "secret"), "denied");
  assert.equal(opsRetentionAuth({ CRYPT4_OPS_TOKEN: "secret" }, null), "denied");
});

test("purge is a no-op when the window is not configured", async () => {
  const db = openDatabase(":memory:");
  try {
    const now = Date.now();
    seed(db, now);
    const out = await purgeExpired({ DB: db }, now);
    assert.equal(out.configured, false);
    assert.equal(count(db, "intake"), 2);
    assert.equal(count(db, "contact_requests"), 2);
    assert.equal(count(db, "privacy_requests"), 1);
  } finally {
    db.close();
  }
});
