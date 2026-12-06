import { createAppServer } from "./http.mjs";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import app from "../worker/index.js";

const origin = new URL(process.env.CRYPT4_ORIGIN ?? "http://127.0.0.1:8080");

// Production persistence is PostgreSQL (self-hosted on Coolify) via DATABASE_URL.
// SQLite remains available only for local development and tests.
async function openStore() {
  if (process.env.DATABASE_URL) {
    const { openPostgres } = await import("./postgres.mjs");
    return openPostgres(process.env.DATABASE_URL);
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("DATABASE_URL (PostgreSQL) is required when NODE_ENV=production; SQLite is development-only");
  }
  const { openDatabase } = await import("./sqlite.mjs");
  const file = process.env.CRYPT4_DATABASE ?? "data/crypt4.sqlite";
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  return openDatabase(file);
}

let database;
try {
  database = await openStore();
} catch (error) {
  console.error("CRYPT4 storage unavailable:", error.message);
  process.exit(1);
}
const env = {
  DB: database,
  INTAKE_ENABLED: process.env.CRYPT4_INTAKE_ENABLED ?? "false",
  CRYPT4_AUTH_ORIGIN: origin.origin,
  TAKATAK_ISSUER: process.env.TAKATAK_ISSUER,
  TAKATAK_CLIENT_ID: process.env.TAKATAK_CLIENT_ID,
  TAKATAK_CLIENT_SECRET: process.env.TAKATAK_CLIENT_SECRET,
  INTAKE_RATE_MAX: process.env.CRYPT4_INTAKE_RATE_MAX,
  INTAKE_RATE_WINDOW_SECONDS: process.env.CRYPT4_INTAKE_RATE_WINDOW_SECONDS,
};
const hops = Number(process.env.CRYPT4_TRUSTED_PROXY_HOPS ?? 0);
const trustedProxyHops = Number.isInteger(hops) && hops >= 0 && hops <= 5 ? hops : 0;
const server = createAppServer(app, env, origin, { trustedProxyHops });
server.listen(Number(process.env.PORT ?? 8080), process.env.HOST ?? "127.0.0.1");
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => server.close(() => database.close()));
}
