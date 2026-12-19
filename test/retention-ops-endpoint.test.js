import assert from "node:assert/strict";
import { test } from "node:test";
import app from "../worker/index.js";
import { openDatabase } from "../scripts/sqlite.mjs";

const origin = "https://crypt4.example.test";
const DAY = 86400000;

function dbWithOldRow() {
  const db = openDatabase(":memory:");
  db.prepare("INSERT INTO contact_requests (id, request_key, fingerprint, kind, name, email, locale, notice_version, created_at) VALUES (?,?,?,?,?,?,?,?,?)")
    .bind(crypto.randomUUID(), crypto.randomUUID(), "fp", "demo", "Old", "o@x.co", "fr", "n", Date.now() - 400 * DAY).run();
  return db;
}
const post = (env, auth) => app.fetch(new Request(origin + "/v1/ops/retention", {
  method: "POST", headers: auth ? { authorization: auth } : {},
}), env);
const count = (db) => db.prepare("SELECT COUNT(*) AS n FROM contact_requests").first().n;

test("ops retention endpoint is 404 when CRYPT4_OPS_TOKEN is unset", async (t) => {
  const db = dbWithOldRow();
  t.after(() => db.close());
  const res = await post({ DB: db, CRYPT4_RETENTION_DAYS: "365" }, "Bearer anything");
  assert.equal(res.status, 404);
  assert.equal(count(db), 1);
});

test("ops retention endpoint rejects a wrong or missing token with 401", async (t) => {
  const db = dbWithOldRow();
  t.after(() => db.close());
  const env = { DB: db, CRYPT4_RETENTION_DAYS: "365", CRYPT4_OPS_TOKEN: "s3cret" };
  assert.equal((await post(env, "Bearer nope")).status, 401);
  assert.equal((await post(env, null)).status, 401);
  assert.equal(count(db), 1);
});

test("ops retention endpoint purges with the right token when a window is set", async (t) => {
  const db = dbWithOldRow();
  t.after(() => db.close());
  const res = await post({ DB: db, CRYPT4_RETENTION_DAYS: "365", CRYPT4_OPS_TOKEN: "s3cret" }, "Bearer s3cret");
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.configured, true);
  assert.equal(body.deleted.contact_requests, 1);
  assert.equal(count(db), 0);
});

test("ops retention endpoint with token but no window set deletes nothing", async (t) => {
  const db = dbWithOldRow();
  t.after(() => db.close());
  const res = await post({ DB: db, CRYPT4_OPS_TOKEN: "s3cret" }, "Bearer s3cret");
  assert.equal(res.status, 200);
  assert.equal((await res.json()).configured, false);
  assert.equal(count(db), 1);
});
