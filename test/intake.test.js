import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import app from "../worker/index.js";
import { openDatabase } from "../scripts/sqlite.mjs";

const origin = "https://preview.example";
const route = origin + "/v1/public/demo-requests";
const payload = {
  kind: "demo", organization: "Équipe Exemple", email: "demo@example.test",
  locale: "fr", accepted: true, notice: "2026-12-04",
};
function send(db, key, input = payload, requestOrigin = origin, enabled = "true") {
  return app.fetch(new Request(route, {
    method: "POST",
    headers: { origin: requestOrigin, "content-type": "application/json", "idempotency-key": key },
    body: JSON.stringify(input),
  }), { DB: db, INTAKE_ENABLED: enabled });
}

test("French and English pages, assets, readiness and HTTP methods", async () => {
  const db = openDatabase(":memory:");
  try {
    for (const [path, language] of [["/securise/", "fr"], ["/en/secure/", "en"]]) {
      const response = await app.fetch(new Request(origin + path), { DB: db });
      assert.equal(response.status, 200);
      assert.match(await response.text(), new RegExp('<html lang="' + language + '"'));
    }
    assert.equal((await app.fetch(new Request(origin + "/intake.js"), {})).status, 200);
    assert.equal((await app.fetch(new Request(origin + "/readyz"), { DB: db })).status, 200);
    assert.equal((await app.fetch(new Request(origin + "/readyz"), {})).status, 503);
    assert.equal((await app.fetch(new Request(route), {})).status, 405);
    const head = await app.fetch(new Request(origin + "/healthz", { method: "HEAD" }), {});
    assert.equal(head.status, 200);
    assert.equal(await head.text(), "");
  } finally {
    db.close();
  }
});

test("durable receipt, identical retry and conflicting retry", async () => {
  const directory = mkdtempSync(join(tmpdir(), "crypt4-"));
  const filename = join(directory, "intake.sqlite");
  const key = crypto.randomUUID();
  let db = openDatabase(filename);
  try {
    const first = await send(db, key);
    assert.equal(first.status, 202);
    const value = await first.json();
    db.close();
    db = openDatabase(filename);
    const retry = await send(db, key);
    assert.equal(retry.status, 200);
    assert.deepEqual(await retry.json(), value);
    assert.equal((await send(db, key, { ...payload, kind: "partner" })).status, 409);
    assert.equal((await db.prepare("SELECT count(*) AS total FROM intake").first()).total, 1);
  } finally {
    db.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test("intake rejects disabled, cross-origin, invalid consent, and oversized requests", async () => {
  const db = openDatabase(":memory:");
  try {
    const key = crypto.randomUUID();
    assert.equal((await send(db, key, payload, origin, "false")).status, 503);
    assert.equal((await send(db, key, payload, "https://other.example")).status, 403);
    assert.equal((await send(db, key, { ...payload, accepted: false })).status, 400);
    assert.equal((await send(db, key, { ...payload, organization: "x".repeat(5000) })).status, 400);
    assert.equal((await send(db, key, { ...payload, kind: "partner", locale: "en" })).status, 202);
  } finally {
    db.close();
  }
});

test("intake limits new submissions per client address without breaking idempotent retries", async () => {
  const db = openDatabase(":memory:");
  const fromAddress = (address, key, body = payload) => app.fetch(new Request(route, {
    method: "POST",
    headers: { origin, "content-type": "application/json", "idempotency-key": key, "x-crypt4-client-ip": address },
    body: JSON.stringify(body),
  }), { DB: db, INTAKE_ENABLED: "true", INTAKE_RATE_MAX: "3", INTAKE_RATE_WINDOW_SECONDS: "60" });
  try {
    const keys = Array.from({ length: 4 }, () => crypto.randomUUID());
    for (const key of keys.slice(0, 3)) assert.equal((await fromAddress("198.51.100.7", key)).status, 202);
    const limited = await fromAddress("198.51.100.7", keys[3]);
    assert.equal(limited.status, 429);
    assert.equal(limited.headers.get("retry-after"), "60");
    assert.deepEqual(await limited.json(), { error: "rate_limited" });
    assert.equal((await fromAddress("198.51.100.7", keys[0])).status, 200);
    assert.equal((await fromAddress("198.51.100.7", keys[0], { ...payload, kind: "partner" })).status, 409);
    assert.equal((await fromAddress("203.0.113.9", keys[3])).status, 202);
    assert.equal((await db.prepare("SELECT count(*) AS total FROM intake").first()).total, 4);
    const stored = db.prepare("SELECT client_hash FROM intake_attempts").bind().all().results;
    assert.ok(stored.every((row) => /^[0-9a-f]{64}$/.test(row.client_hash) && !row.client_hash.includes("198.51")));
    db.prepare("UPDATE intake_attempts SET created_at = created_at - 61000").bind().run();
    assert.equal((await fromAddress("198.51.100.7", crypto.randomUUID())).status, 202);
    assert.equal(db.prepare("SELECT count(*) AS total FROM intake_attempts").bind().first().total, 1);
  } finally {
    db.close();
  }
});
