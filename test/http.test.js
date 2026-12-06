import assert from "node:assert/strict";
import { test } from "node:test";
import { request } from "node:http";
import { once } from "node:events";
import { createAppServer } from "../scripts/http.mjs";
import app from "../worker/index.js";
import { openDatabase } from "../scripts/sqlite.mjs";

async function start(t, application, env = {}) {
  const server = createAppServer(application, env, new URL("https://crypt4.example.test"));
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return (path, method = "GET") => new Promise((resolve, reject) => {
    const req = request({ hostname: "127.0.0.1", port: server.address().port, path, method }, (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (part) => { body += part; });
      res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body }));
      res.on("error", reject);
    });
    req.on("error", reject);
    req.end();
  });
}

test("HTTP adapter preserves both OIDC redirect cookies including expiry commas", async (t) => {
  const cookies = [
    "__Host-crypt4_state=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0",
    "__Host-crypt4_session=test; Path=/; HttpOnly; Secure; SameSite=Lax; Expires=Wed, 09 Jun 2027 10:18:14 GMT",
  ];
  const call = await start(t, { async fetch(req) {
    assert.equal(req.url, "https://crypt4.example.test/auth/callback?code=test");
    const headers = new Headers({ Location: "/espace/", "Cache-Control": "no-store" });
    cookies.forEach((cookie) => headers.append("Set-Cookie", cookie));
    return new Response(null, { status: 303, headers });
  } });
  const response = await call("/auth/callback?code=test");
  assert.equal(response.status, 303);
  assert.equal(response.headers.location, "/espace/");
  assert.equal(response.headers["cache-control"], "no-store");
  assert.deepEqual(response.headers["set-cookie"], cookies);
  assert.equal(response.body, "");
});

test("Node HTTP adapter serves real workspace, readiness and rejects foreign URLs", async (t) => {
  const db = openDatabase(":memory:");
  t.after(() => db.close());
  const call = await start(t, app, { DB: db });
  assert.equal((await call("/readyz")).status, 200);
  assert.match((await call("/espace/")).body, /Espace CRYPT4/);
  assert.equal((await call("/espace/", "HEAD")).body, "");
  assert.equal((await call("/v1/session/context")).status, 401);
  assert.equal((await call("//other.example/path")).status, 400);
  assert.equal((await call("/\\other.example/path")).status, 400);
});

test("HTTP adapter handles application failure without leaking details", async (t) => {
  const call = await start(t, { async fetch() { throw new Error("private diagnostic"); } });
  const response = await call("/");
  assert.equal(response.status, 500);
  assert.equal(response.body, "");
});

test("security transparency center is bilingual and distinguishes implemented from unavailable features", async (t) => {
  const db = openDatabase(":memory:");
  t.after(() => db.close());
  const call = await start(t, app, { DB: db });
  const fr = await call("/securise/securite/");
  assert.equal(fr.status, 200);
  assert.match(fr.headers["content-type"], /text\/html/);
  assert.match(fr.body, /La sécurité, sans promesses floues/);
  assert.match(fr.body, /Gestion des sessions du portail/);
  assert.match(fr.body, /ne sont pas annoncés comme fonctions de production/);
  const en = await call("/en/secure/security/");
  assert.equal(en.status, 200);
  assert.match(en.body, /Security, without vague promises/);
  assert.match(en.body, /Capabilities not represented as available/);
  assert.equal((await call("/securise/securite/", "POST")).status, 405);
});

test("Node adapter sets the client address itself and ignores spoofed address headers", async (t) => {
  const seen = [];
  const echo = { async fetch(req) {
    seen.push([req.headers.get("x-crypt4-client-ip"), req.headers.get("cf-connecting-ip")]);
    return new Response(null, { status: 204 });
  } };
  const send = (call, headers) => new Promise((resolve, reject) => {
    const req = request({ hostname: "127.0.0.1", port: call.port, path: "/", headers }, (res) => { res.resume(); res.on("end", resolve); });
    req.on("error", reject);
    req.end();
  });
  for (const hops of [0, 1]) {
    const server = createAppServer(echo, {}, new URL("https://crypt4.example.test"), { trustedProxyHops: hops });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    t.after(() => new Promise((resolve) => server.close(resolve)));
    await send({ port: server.address().port }, {
      "x-crypt4-client-ip": "10.9.9.9", "cf-connecting-ip": "10.8.8.8", "x-forwarded-for": "10.7.7.7, 192.0.2.44",
    });
  }
  assert.deepEqual(seen, [["127.0.0.1", null], ["192.0.2.44", null]]);
});
