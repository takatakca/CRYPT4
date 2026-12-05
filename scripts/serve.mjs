import { createAppServer } from "./http.mjs";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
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
const server = createAppServer(app, env, origin);
server.listen(Number(process.env.PORT ?? 8080), process.env.HOST ?? "127.0.0.1");
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => server.close(() => database.close()));
}
