import { createServer } from "node:http";
import { Readable } from "node:stream";

// Address used for abuse limits. With trustedProxyHops = n (n reverse proxies in
// front of the service, e.g. 1 for Coolify/Traefik), the client is the n-th
// X-Forwarded-For entry from the right; otherwise the TCP peer is used.
export function clientAddress(incoming, trustedProxyHops = 0) {
  const peer = incoming.socket?.remoteAddress ?? "unknown";
  if (!trustedProxyHops) return peer;
  const forwarded = String(incoming.headers["x-forwarded-for"] ?? "").split(",").map((part) => part.trim()).filter(Boolean);
  return forwarded[forwarded.length - trustedProxyHops] ?? peer;
}

export function createAppServer(app, env, origin, { trustedProxyHops = 0 } = {}) {
  const server = createServer(async (incoming, outgoing) => {
    if (!incoming.url?.startsWith("/") || incoming.url.startsWith("//")) {
      outgoing.writeHead(400).end();
      return;
    }
    try {
      const hasBody = !["GET", "HEAD"].includes(incoming.method);
      const url = new URL(incoming.url, origin);
      if (url.origin !== origin.origin) {
        outgoing.writeHead(400).end();
        return;
      }
      const requestHeaders = new Headers();
      for (const [name, value] of Object.entries(incoming.headers)) {
        if (name === "cf-connecting-ip" || name === "x-crypt4-client-ip") continue;
        for (const item of Array.isArray(value) ? value : [value]) requestHeaders.append(name, item);
      }
      requestHeaders.set("x-crypt4-client-ip", clientAddress(incoming, trustedProxyHops));
      const request = new Request(url, {
        method: incoming.method,
        headers: requestHeaders,
        ...(hasBody ? { body: Readable.toWeb(incoming), duplex: "half" } : {}),
      });
      const result = await app.fetch(request, env);
      const headers = Object.fromEntries(result.headers);
      // Set-Cookie is not a comma-separated header: preserve each cookie.
      const cookies = result.headers.getSetCookie();
      if (cookies.length) headers["set-cookie"] = cookies;
      outgoing.writeHead(result.status, headers);
      if (result.body) Readable.fromWeb(result.body).pipe(outgoing);
      else outgoing.end();
    } catch {
      if (!outgoing.headersSent) outgoing.writeHead(500);
      outgoing.end();
    }
  });
  server.requestTimeout = 15_000;
  server.headersTimeout = 10_000;
  return server;
}
