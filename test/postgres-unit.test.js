import assert from "node:assert/strict";
import { test } from "node:test";
import { parseDatabaseUrl, toPositional } from "../scripts/postgres.mjs";

test("D1-style placeholders become PostgreSQL positional parameters outside quotes", () => {
  assert.equal(toPositional("SELECT ? , ?"), "SELECT $1 , $2");
  assert.equal(toPositional("SELECT 'a?b', ? WHERE x = 'it''s?'"), "SELECT 'a?b', $1 WHERE x = 'it''s?'");
  assert.equal(toPositional('SELECT "q?" FROM t WHERE a = ?'), 'SELECT "q?" FROM t WHERE a = $1');
  assert.equal(toPositional("SELECT 1"), "SELECT 1");
});

test("DATABASE_URL parsing keeps credentials out of defaults and rejects unsupported modes", () => {
  const config = parseDatabaseUrl("postgres://crypt4:p%40ss@db.internal:6543/crypt4?sslmode=require&pool_max=3");
  assert.deepEqual(
    { ...config },
    { host: "db.internal", port: 6543, user: "crypt4", password: "p@ss", database: "crypt4", sslmode: "require", sslrootcert: null, max: 3 },
  );
  assert.equal(parseDatabaseUrl("postgresql://u@h/").database, "u");
  assert.equal(parseDatabaseUrl("postgres://u@h/d").sslmode, "disable");
  assert.equal(parseDatabaseUrl("postgres://u@h/d?pool_max=999").max, 20);
  assert.throws(() => parseDatabaseUrl("mysql://u@h/d"), /postgres/);
  assert.throws(() => parseDatabaseUrl("mongodb://u@h/d"), /postgres/);
  assert.throws(() => parseDatabaseUrl("postgres://u@h/d?sslmode=prefer"), /sslmode/);
});
