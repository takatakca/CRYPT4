import assert from "node:assert/strict";
import { test } from "node:test";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import app from "../worker/index.js";
import { openDatabase } from "../scripts/sqlite.mjs";

const origin = "https://crypt4.example.test";
const issuer = "https://identity.example.test";
const clientId = "crypt4-pilot";

test("TAKATAK OIDC flow consumes state, checks nonce, and authorizes only current local grants", async (t) => {
  const db = openDatabase(":memory:");
  t.after(() => db.close());
  const env = { DB: db, CRYPT4_AUTH_ORIGIN: origin, TAKATAK_ISSUER: issuer, TAKATAK_CLIENT_ID: clientId };
  await db.prepare("INSERT INTO organizations VALUES ('a','Alpha','active'),('b','Beta','active')").bind().run();
  await db.prepare("INSERT INTO memberships VALUES ('a',?,'alice','org_admin',NULL),('b',?,'bob','member',NULL)").bind(issuer, issuer).run();
  await db.prepare("INSERT INTO operators VALUES (?,'alice',NULL)").bind(issuer).run();
  await db.prepare(
    "INSERT INTO intake (id, request_key, fingerprint, kind, organization, email, locale, notice_version, created_at) VALUES (?, 'key', 'hash', 'demo', '<img src=x>', 'demo@example.test', 'fr', '1', 1)"
  ).bind("eb34f8ff-a015-4d70-9501-c97297bf02a5").run();

  const { privateKey, publicKey } = await generateKeyPair("ES256");
  const jwk = { ...await exportJWK(publicKey), kid: "crypt4-test", alg: "ES256" };
  let activeNonce;
  let expectedChallenge;
  let subject = "alice";
  let issueWrongNonce = true;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const endpoint = String(url);
    if (endpoint === issuer + "/.well-known/openid-configuration") {
      assert.equal(options.cache, "no-store");
      assert.equal(options.redirect, "error");
      return Response.json({
        issuer, authorization_endpoint: issuer + "/authorize",
        token_endpoint: issuer + "/token", jwks_uri: issuer + "/jwks",
        code_challenge_methods_supported: ["S256"],
      });
    }
    if (endpoint === issuer + "/jwks") {
      assert.equal(options.cache, "no-store");
      assert.equal(options.redirect, "manual");
      return Response.json({ keys: [jwk] });
    }
    if (endpoint === issuer + "/token") {
      assert.equal(options.cache, "no-store");
      assert.equal(options.redirect, "error");
      assert.equal(options.body.get("redirect_uri"), origin + "/auth/callback");
      assert.equal(options.body.get("client_id"), clientId);
      const verifier = options.body.get("code_verifier");
      const challenge = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
      assert.equal(Buffer.from(challenge).toString("base64url"), expectedChallenge);
      const token = await new SignJWT({ nonce: issueWrongNonce ? "wrong" : activeNonce })
        .setProtectedHeader({ alg: "ES256", kid: jwk.kid }).setIssuer(issuer).setAudience(clientId)
        .setSubject(subject).setIssuedAt().setExpirationTime("2m").sign(privateKey);
      return Response.json({ id_token: token });
    }
    throw new Error("Unexpected identity request " + endpoint);
  });

  async function request(path, options = {}) {
    return app.fetch(new Request(origin + path, options), env);
  }
  async function login() {
    const start = await request("/auth/start");
    assert.equal(start.status, 303);
    const destination = new URL(start.headers.get("location"));
    activeNonce = destination.searchParams.get("nonce");
    expectedChallenge = destination.searchParams.get("code_challenge");
    assert.equal(destination.searchParams.get("code_challenge_method"), "S256");
    const state = destination.searchParams.get("state");
    const stateCookie = start.headers.getSetCookie()[0].split(";")[0];
    const callback = "/auth/callback?code=authorization-code&state=" + state;
    return { callback, options: { headers: { cookie: stateCookie } } };
  }

  const invalid = await login();
  const rejected = await request(invalid.callback, invalid.options);
  assert.equal(rejected.headers.get("location"), "/espace/?connexion=echec");
  issueWrongNonce = false;
  assert.equal((await request(invalid.callback, invalid.options)).headers.get("location"), "/espace/?connexion=echec");
  const valid = await login();
  const accepted = await request(valid.callback, valid.options);
  assert.equal(accepted.headers.get("location"), "/espace/");
  const session = accepted.headers.getSetCookie().find((value) => value.startsWith("__Host-crypt4_session="));
  assert.match(session, /HttpOnly; Secure; SameSite=Lax/);
  const cookie = session.split(";")[0];
  const context = await request("/v1/session/context", { headers: { cookie } });
  assert.deepEqual(await context.json(), { memberships: [{ id: "a", name: "Alpha", role: "org_admin" }], operator: true });
  const html = await (await request("/espace/", { headers: { cookie } })).text();
  assert.match(html, /&lt;img src=x&gt;/);
  assert.doesNotMatch(html, /Beta|<img src=x>/);
  const action = "/v1/operator/intake/eb34f8ff-a015-4d70-9501-c97297bf02a5/in_review";
  assert.equal((await request(action, { method: "POST", headers: { cookie, origin: issuer } })).status, 403);
  assert.equal((await request(action, { method: "POST", headers: { cookie, origin: "null" } })).status, 403);
  assert.equal((await request(action, {
    method: "POST", headers: { cookie, origin: "null", "sec-fetch-site": "same-origin" },
  })).status, 303);
  assert.equal((await request(action, { method: "POST", headers: { cookie, origin } })).status, 404);

  subject = "bob";
  const member = await login();
  const memberResult = await request(member.callback, member.options);
  const memberCookie = memberResult.headers.getSetCookie()[1].split(";")[0];
  const memberContext = await request("/v1/session/context", { headers: { cookie: memberCookie } });
  assert.deepEqual(await memberContext.json(), { memberships: [{ id: "b", name: "Beta", role: "member" }], operator: false });
  assert.doesNotMatch(await (await request("/espace/", { headers: { cookie: memberCookie } })).text(), /Demandes reçues|demo@example/);

  await db.prepare("UPDATE memberships SET revoked_at = 1 WHERE subject = 'alice'").bind().run();
  await db.prepare("UPDATE operators SET revoked_at = 1 WHERE subject = 'alice'").bind().run();
  const revoked = await request("/v1/session/context", { headers: { cookie } });
  assert.deepEqual(await revoked.json(), { memberships: [], operator: false });
  assert.equal((await request(action.replace("in_review", "closed"), { method: "POST", headers: { cookie, origin } })).status, 404);
  assert.equal((await request("/auth/logout", { method: "POST", headers: { cookie, origin } })).status, 303);
  assert.equal((await request("/v1/session/context", { headers: { cookie } })).status, 401);
});

test("workspace is accessible as a setup screen while the issuer is unconfigured", async () => {
  assert.match(await (await app.fetch(new Request(origin + "/en/workspace/"), {})).text(), /awaiting CRYPT4 client registration/);
  assert.equal((await app.fetch(new Request(origin + "/auth/start"), {})).status, 503);
  assert.equal((await app.fetch(new Request(origin + "/v1/session/context"), {})).status, 401);
});


for (const [field, path] of Object.entries({
  authorization_endpoint: "/authorize",
  token_endpoint: "/token",
  jwks_uri: "/jwks",
})) {
  test(`TAKATAK OIDC discovery rejects an unapproved cross-origin ${field}`, async (t) => {
    const db = openDatabase(":memory:");
    t.after(() => db.close());
    const env = { DB: db, CRYPT4_AUTH_ORIGIN: origin, TAKATAK_ISSUER: issuer, TAKATAK_CLIENT_ID: clientId };
    const attackerOrigin = "https://unapproved-identity.example.test";
    const metadata = {
      issuer,
      authorization_endpoint: issuer + "/authorize",
      token_endpoint: issuer + "/token",
      jwks_uri: issuer + "/jwks",
      code_challenge_methods_supported: ["S256"],
    };
    metadata[field] = attackerOrigin + path;
    const calls = [];
    t.mock.method(globalThis, "fetch", async (url) => {
      calls.push(String(url));
      return Response.json(metadata);
    });
    const response = await app.fetch(new Request(origin + "/auth/start"), env);
    assert.equal(response.status, 503);
    assert.deepEqual(calls, [issuer + "/.well-known/openid-configuration"]);
  });
}

test("TAKATAK OIDC permits only explicitly allowlisted additional HTTPS endpoint origins", async (t) => {
  const db = openDatabase(":memory:");
  t.after(() => db.close());
  const endpointOrigin = "https://identity-edge.example.test";
  const env = {
    DB: db, CRYPT4_AUTH_ORIGIN: origin, TAKATAK_ISSUER: issuer, TAKATAK_CLIENT_ID: clientId,
    TAKATAK_ALLOWED_ENDPOINT_ORIGINS: endpointOrigin,
  };
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url) => {
    calls.push(String(url));
    return Response.json({
      issuer,
      authorization_endpoint: endpointOrigin + "/authorize",
      token_endpoint: endpointOrigin + "/token",
      jwks_uri: endpointOrigin + "/jwks",
      code_challenge_methods_supported: ["S256"],
    });
  });
  const response = await app.fetch(new Request(origin + "/auth/start"), env);
  assert.equal(response.status, 303);
  assert.equal(new URL(response.headers.get("location")).origin, endpointOrigin);
  assert.deepEqual(calls, [issuer + "/.well-known/openid-configuration"]);
});

test("TAKATAK OIDC fails closed on a malformed endpoint-origin allowlist", async (t) => {
  const db = openDatabase(":memory:");
  t.after(() => db.close());
  const env = {
    DB: db, CRYPT4_AUTH_ORIGIN: origin, TAKATAK_ISSUER: issuer, TAKATAK_CLIENT_ID: clientId,
    TAKATAK_ALLOWED_ENDPOINT_ORIGINS: "https://identity-edge.example.test/path",
  };
  const calls = [];
  t.mock.method(globalThis, "fetch", async (...args) => {
    calls.push(args);
    throw new Error("Discovery must not be fetched with an invalid allowlist");
  });
  const response = await app.fetch(new Request(origin + "/auth/start"), env);
  assert.equal(response.status, 503);
  assert.equal(calls.length, 0);
});
