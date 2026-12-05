import assert from "node:assert/strict";
import { test } from "node:test";
import { createHash } from "node:crypto";
import app from "../worker/index.js";
import { openDatabase } from "../scripts/sqlite.mjs";

test("session management preserves current login and isolates subjects and issuers", async (t) => {
  const db = openDatabase(":memory:");
  t.after(() => db.close());
  const origin = "https://crypt4.example.test";
  const issuer = "https://identity.example.test";
  const env = { DB: db, CRYPT4_AUTH_ORIGIN: origin, TAKATAK_ISSUER: issuer, TAKATAK_CLIENT_ID: "crypt4" };
  const tokens = ["a", "b", "c", "d", "e"].map((n) => n.repeat(64));
  const hashes = tokens.map((token) => createHash("sha256").update(token).digest("hex"));
  for (let i = 0; i < tokens.length; i++) {
    db.prepare("INSERT INTO workspace_sessions VALUES (?, ?, ?, ?)").bind(
      hashes[i], i === 3 ? "https://other.example.test" : issuer,
      i === 2 ? "bob" : "alice", Date.now() + (i === 4 ? -1000 : 60000),
    ).run();
  }
  const call = (path, options = {}, token = tokens[0]) => app.fetch(new Request(origin + path, {
    ...options, headers: { cookie: "__Host-crypt4_session=" + token, ...options.headers },
  }), env);
  const summary = await call("/v1/session/summary");
  assert.equal(summary.headers.get("cache-control"), "no-store");
  assert.deepEqual(await summary.json(), { active: 2 });
  const html = await (await call("/en/workspace/")).text();
  assert.match(html, /Active sessions: 2/);
  assert.match(html, /Sign out other sessions/);
  for (const secret of [...tokens, ...hashes]) assert.ok(!html.includes(secret));
  assert.equal((await call("/v1/session/summary", {}, tokens[4])).status, 401);
  assert.equal((await call("/v1/session/summary", {}, tokens[3])).status, 401);
  const path = "/v1/session/revoke-others";
  assert.equal((await call(path)).status, 405);
  assert.equal((await call(path, { method: "POST" })).status, 403);
  assert.equal((await call(path, { method: "POST", headers: { origin: "https://evil.example" } })).status, 403);
  assert.equal((await call(path, { method: "POST", headers: { origin, "sec-fetch-site": "cross-site" } })).status, 403);
  assert.equal((await call(path, { method: "POST", headers: { origin } }, tokens[4])).status, 401);
  assert.deepEqual(await (await call("/v1/session/summary")).json(), { active: 2 });
  const result = await call(path + "?lang=en", { method: "POST", headers: { origin } });
  assert.equal(result.status, 303);
  assert.equal(result.headers.get("location"), "/en/workspace/?sessions=revoked");
  assert.deepEqual(await (await call("/v1/session/summary")).json(), { active: 1 });
  assert.equal((await call("/v1/session/context", {}, tokens[1])).status, 401);
  assert.equal((await call("/v1/session/context", {}, tokens[2])).status, 200);
  assert.ok(db.prepare("SELECT 1 FROM workspace_sessions WHERE token_hash = ?").bind(hashes[3]).first());
  assert.equal((await call(path, { method: "POST", headers: { origin } })).status, 303);
  assert.match(await (await call("/espace/?sessions=revoked")).text(), /Les autres sessions/);
});
