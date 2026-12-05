import { createServer } from "node:http";
import { Readable } from "node:stream";

export function createAppServer(app, env, origin) {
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
      const request = new Request(url, {
        method: incoming.method,
        headers: incoming.headers,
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
