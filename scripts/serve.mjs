import { createServer } from "node:http";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { Readable } from "node:stream";
import app from "../worker/index.js";
import { openDatabase } from "./sqlite.mjs";

const origin = new URL(process.env.CRYPT4_ORIGIN ?? "http://127.0.0.1:8080");
const file = process.env.CRYPT4_DATABASE ?? "data/crypt4.sqlite";
mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
const database = openDatabase(file);
const env = {
  DB: database,
  INTAKE_ENABLED: process.env.CRYPT4_INTAKE_ENABLED ?? "false",
  CRYPT4_AUTH_ORIGIN: origin.origin,
  TAKATAK_ISSUER: process.env.TAKATAK_ISSUER,
  TAKATAK_CLIENT_ID: process.env.TAKATAK_CLIENT_ID,
  TAKATAK_CLIENT_SECRET: process.env.TAKATAK_CLIENT_SECRET,
};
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
    outgoing.writeHead(result.status, Object.fromEntries(result.headers));
    if (result.body) Readable.fromWeb(result.body).pipe(outgoing);
    else outgoing.end();
  } catch {
    if (!outgoing.headersSent) outgoing.writeHead(500);
    outgoing.end();
  }
});
server.requestTimeout = 15_000;
server.headersTimeout = 10_000;
server.listen(Number(process.env.PORT ?? 8080), process.env.HOST ?? "127.0.0.1");
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => server.close(() => database.close()));
}
