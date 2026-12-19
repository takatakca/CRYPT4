import { createRemoteJWKSet, customFetch, jwtVerify } from "jose";

const sessionCookie = "__Host-crypt4_session";
const stateCookie = "__Host-crypt4_state";
const hexPattern = /^[0-9a-f]{64}$/;
const sessionSeconds = 8 * 60 * 60;
const loginSeconds = 5 * 60;
const algorithms = ["ES256", "RS256", "EdDSA"];

export function configFor(env) {
  if (!env.CRYPT4_AUTH_ORIGIN || !env.TAKATAK_ISSUER || !env.TAKATAK_CLIENT_ID || !env.DB) return null;
  try {
    const origin = new URL(env.CRYPT4_AUTH_ORIGIN);
    const issuerValue = env.TAKATAK_ISSUER.replace(/\/$/, "");
    const issuer = new URL(issuerValue);
    if (origin.origin !== env.CRYPT4_AUTH_ORIGIN || !safeEndpoint(issuer) || issuer.search ||
        issuer.href.replace(/\/$/, "") !== issuerValue ||
        (origin.protocol !== "https:" && !["127.0.0.1", "localhost"].includes(origin.hostname))) return null;
    return {
      origin: origin.origin, issuer: issuerValue,
      allowedEndpointOrigins: endpointOriginsFor(issuer, env.TAKATAK_ALLOWED_ENDPOINT_ORIGINS),
      clientId: env.TAKATAK_CLIENT_ID, secret: env.TAKATAK_CLIENT_SECRET,
      redirect: origin.origin + "/auth/callback",
    };
  } catch {
    return null;
  }
}

function safeEndpoint(url) {
  return url.protocol === "https:" && !url.username && !url.password && !url.hash;
}

// OIDC metadata is trusted only when every endpoint shares the issuer origin or
// an exact HTTPS origin explicitly approved by the operator.
function endpointOriginsFor(issuer, value) {
  const origins = new Set([issuer.origin]);
  if (value === undefined || value === null || value === "") return origins;
  if (typeof value !== "string") throw new Error("Invalid endpoint origin allowlist");
  for (const entry of value.split(",")) {
    const candidate = entry.trim();
    if (!candidate) throw new Error("Invalid endpoint origin allowlist");
    const url = new URL(candidate);
    if (!safeEndpoint(url) || url.origin !== candidate || url.pathname !== "/" || url.search) {
      throw new Error("Invalid endpoint origin allowlist");
    }
    origins.add(url.origin);
  }
  return origins;
}

function trustedEndpoint(value, allowedOrigins) {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return safeEndpoint(url) && allowedOrigins.has(url.origin);
  } catch {
    return false;
  }
}

function randomSecret() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) => n.toString(16).padStart(2, "0")).join("");
}

async function digest(value) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
}

async function hash(value) {
  return Array.from(await digest(value), (n) => n.toString(16).padStart(2, "0")).join("");
}

function base64url(bytes) {
  return btoa(String.fromCharCode(...bytes)).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function cookie(name, token, seconds) {
  return `${name}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${seconds}`;
}

function readCookie(request, name) {
  const prefix = name + "=";
  const values = (request.headers.get("cookie") ?? "").split(";").map((s) => s.trim()).filter((s) => s.startsWith(prefix));
  if (values.length !== 1) return null;
  const value = values[0].slice(prefix.length);
  return hexPattern.test(value) ? value : null;
}

function redirect(url, cookies = []) {
  const headers = new Headers({
    Location: url, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer",
  });
  for (const value of cookies) headers.append("Set-Cookie", value);
  return new Response(null, { status: 303, headers });
}

async function fetchJson(uri, options = {}) {
  const response = await fetch(uri, { ...options, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(6500) });
  if (!response.ok || !response.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    throw new Error("Identity provider response");
  }
  return response.json();
}

async function discovery(config) {
  const data = await fetchJson(config.issuer + "/.well-known/openid-configuration");
  if (data.issuer !== config.issuer || !data.code_challenge_methods_supported?.includes("S256")) {
    throw new Error("Issuer or PKCE mismatch");
  }
  for (const key of ["authorization_endpoint", "token_endpoint", "jwks_uri"]) {
    if (!trustedEndpoint(data[key], config.allowedEndpointOrigins)) throw new Error("Invalid endpoint");
  }
  return data;
}

export async function startLogin(request, env, config) {
  const metadata = await discovery(config);
  const state = randomSecret();
  const nonce = randomSecret();
  const verifier = randomSecret();
  const locale = new URL(request.url).searchParams.get("lang") === "en" ? "en" : "fr";
  const now = Date.now();
  await env.DB.prepare("DELETE FROM login_attempts WHERE expires_at <= ?").bind(now).run();
  await env.DB.prepare(
    "INSERT INTO login_attempts (state_hash, issuer, client_id, verifier, nonce, locale, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).bind(await hash(state), config.issuer, config.clientId, verifier, nonce, locale, now + loginSeconds * 1000).run();
  const authorize = new URL(metadata.authorization_endpoint);
  for (const [key, value] of Object.entries({
    client_id: config.clientId, redirect_uri: config.redirect, response_type: "code", scope: "openid",
    state, nonce, code_challenge: base64url(await digest(verifier)), code_challenge_method: "S256",
  })) authorize.searchParams.set(key, value);
  return redirect(authorize.href, [cookie(stateCookie, state, loginSeconds)]);
}

const jwks = new Map();

export async function finishLogin(request, env, config) {
  const params = new URL(request.url).searchParams;
  const state = params.get("state");
  const code = params.get("code");
  const clear = cookie(stateCookie, "", 0);
  const fallback = (locale = "fr") => redirect(locale === "fr" ? "/espace/?connexion=echec" : "/en/workspace/?signin=failed", [clear]);
  if (!state || state !== readCookie(request, stateCookie) || params.getAll("state").length !== 1) return fallback();
  const now = Date.now();
  const attempt = await env.DB.prepare(
    "DELETE FROM login_attempts WHERE state_hash = ? AND issuer = ? AND client_id = ? AND expires_at > ? RETURNING verifier, nonce, locale"
  ).bind(await hash(state), config.issuer, config.clientId, now).first();
  if (!attempt) return fallback();
  if (!code || code.length > 4096 || params.has("error") || params.getAll("code").length !== 1) return fallback(attempt.locale);

  try {
    const metadata = await discovery(config);
    const body = new URLSearchParams({
      grant_type: "authorization_code", code, redirect_uri: config.redirect, code_verifier: attempt.verifier,
      client_id: config.clientId,
    });
    const headers = { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" };
    if (config.secret) {
      const encoded = new URLSearchParams([["", config.clientId], ["", config.secret]]).toString().split("&").map((v) => v.slice(1));
      headers.Authorization = "Basic " + btoa(encoded.join(":"));
      body.delete("client_id");
    }
    const tokens = await fetchJson(metadata.token_endpoint, { method: "POST", headers, body });
    if (typeof tokens.id_token !== "string" || tokens.id_token.length > 16384) return fallback(attempt.locale);
    let resolver = jwks.get(metadata.jwks_uri);
    if (!resolver) {
      resolver = createRemoteJWKSet(new URL(metadata.jwks_uri), {
        timeoutDuration: 6000,
        [customFetch]: (url, options) => fetch(url, { ...options, cache: "no-store", redirect: "manual" }),
      });
      jwks.set(metadata.jwks_uri, resolver);
    }
    const { payload } = await jwtVerify(tokens.id_token, resolver, {
      algorithms, issuer: config.issuer, audience: config.clientId, requiredClaims: ["sub", "exp", "iat"],
      clockTolerance: 5, maxTokenAge: "5m",
    });
    if (payload.nonce !== attempt.nonce || typeof payload.sub !== "string" || !payload.sub || payload.sub.length > 255 ||
        (payload.azp !== undefined && payload.azp !== config.clientId) ||
        (Array.isArray(payload.aud) && payload.aud.length > 1 && payload.azp !== config.clientId)) return fallback(attempt.locale);
    const token = randomSecret();
    await env.DB.prepare("DELETE FROM workspace_sessions WHERE expires_at <= ?").bind(now).run();
    await env.DB.prepare(
      "INSERT INTO workspace_sessions (token_hash, issuer, subject, expires_at) VALUES (?, ?, ?, ?)"
    ).bind(await hash(token), config.issuer, payload.sub, now + sessionSeconds * 1000).run();
    return redirect(attempt.locale === "fr" ? "/espace/" : "/en/workspace/", [clear, cookie(sessionCookie, token, sessionSeconds)]);
  } catch {
    return fallback(attempt.locale);
  }
}

export async function getSession(request, env, config) {
  const token = readCookie(request, sessionCookie);
  if (!token || !config) return null;
  return env.DB.prepare(
    "SELECT token_hash, issuer, subject FROM workspace_sessions WHERE token_hash = ? AND issuer = ? AND expires_at > ?"
  ).bind(await hash(token), config.issuer, Date.now()).first();
}

export async function logout(request, env, locale) {
  const token = readCookie(request, sessionCookie);
  if (token) await env.DB.prepare("DELETE FROM workspace_sessions WHERE token_hash = ?").bind(await hash(token)).run();
  return redirect(locale === "fr" ? "/espace/" : "/en/workspace/", [cookie(sessionCookie, "", 0)]);
}

export async function sessionSummary(env, user) {
  const row = await env.DB.prepare(
    "SELECT COUNT(*) AS active FROM workspace_sessions WHERE issuer = ? AND subject = ? AND expires_at > ?"
  ).bind(user.issuer, user.subject, Date.now()).first();
  return { active: row.active };
}

export async function revokeOtherSessions(env, user) {
  await env.DB.prepare(
    "DELETE FROM workspace_sessions WHERE issuer = ? AND subject = ? AND token_hash <> ?"
  ).bind(user.issuer, user.subject, user.token_hash).run();
}

// Shared with worker/org-admin.js (invitation tokens are stored hashed like sessions).
export { randomSecret, hash as sha256Hex };
