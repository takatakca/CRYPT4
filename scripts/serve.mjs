import { createAppServer } from "./http.mjs";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import app from "../worker/index.js";
import { buildAcknowledgement, deliver } from "./smtp.mjs";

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
  TAKATAK_ALLOWED_ENDPOINT_ORIGINS: process.env.TAKATAK_ALLOWED_ENDPOINT_ORIGINS,
  TAKATAK_CLIENT_ID: process.env.TAKATAK_CLIENT_ID,
  TAKATAK_CLIENT_SECRET: process.env.TAKATAK_CLIENT_SECRET,
  INTAKE_RATE_MAX: process.env.CRYPT4_INTAKE_RATE_MAX,
  INTAKE_RATE_WINDOW_SECONDS: process.env.CRYPT4_INTAKE_RATE_WINDOW_SECONDS,
  // Law 25 retention window (owner-set). Unset => retention purge disabled.
  CRYPT4_RETENTION_DAYS: process.env.CRYPT4_RETENTION_DAYS,
  // Service token for the unattended POST /v1/ops/retention trigger (cron).
  // Unset => that endpoint is disabled (404).
  CRYPT4_OPS_TOKEN: process.env.CRYPT4_OPS_TOKEN,
  // SMTP-only acknowledgement. Delivery stays disabled unless CRYPT4_SMTP_ENABLED
  // is "true" with a full SMTP config; otherwise deliver() is a no-op dry run.
  CRYPT4_SMTP_ENABLED: process.env.CRYPT4_SMTP_ENABLED,
  CRYPT4_SMTP_HOST: process.env.CRYPT4_SMTP_HOST,
  CRYPT4_SMTP_PORT: process.env.CRYPT4_SMTP_PORT,
  CRYPT4_SMTP_FROM: process.env.CRYPT4_SMTP_FROM,
  CRYPT4_SMTP_USER: process.env.CRYPT4_SMTP_USER,
  CRYPT4_SMTP_PASS: process.env.CRYPT4_SMTP_PASS,
  CRYPT4_NEW_CUSTOMER_DISCOUNT: process.env.CRYPT4_NEW_CUSTOMER_DISCOUNT,
  CRYPT4_PLAN_3M_PRICE: process.env.CRYPT4_PLAN_3M_PRICE,
  CRYPT4_PLAN_6M_PRICE: process.env.CRYPT4_PLAN_6M_PRICE,
};
env.acknowledge = async (category, to, reference, locale) => {
  const message = buildAcknowledgement(category, to, reference, locale);
  await deliver(message, env);
};
const hops = Number(process.env.CRYPT4_TRUSTED_PROXY_HOPS ?? 0);
const trustedProxyHops = Number.isInteger(hops) && hops >= 0 && hops <= 5 ? hops : 0;
const server = createAppServer(app, env, origin, { trustedProxyHops });
server.listen(Number(process.env.PORT ?? 8080), process.env.HOST ?? "127.0.0.1");
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => server.close(() => database.close()));
}
