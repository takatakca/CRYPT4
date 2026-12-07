import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Canonical-data guard: the SQLite and PostgreSQL migration lists must stay in
// lockstep, and every referenced migration must exist in both dialect folders.
// This keeps drizzle/ the single source of truth and fails loudly on drift.
const root = fileURLToPath(new URL("..", import.meta.url));

function names(file, varname) {
  const text = readFileSync(root + file, "utf8");
  const match = text.match(new RegExp(varname + "\\s*=\\s*\\[([^\\]]*)\\]"));
  assert.ok(match, varname + " list not found in " + file);
  return [...match[1].matchAll(/"([^"]+\.sql)"/g)].map((m) => m[1]);
}

test("SQLite and PostgreSQL migration lists stay identical and every file exists", () => {
  const sqlite = names("scripts/sqlite.mjs", "migrations");
  const postgres = names("scripts/postgres.mjs", "MIGRATIONS");
  assert.deepEqual(sqlite, postgres, "sqlite.mjs and postgres.mjs migration lists diverged");
  assert.ok(sqlite.includes("0002_commerce.sql"), "0002_commerce.sql must be registered");
  for (const name of sqlite) {
    assert.ok(existsSync(root + "drizzle/" + name), "missing SQLite migration drizzle/" + name);
    assert.ok(existsSync(root + "drizzle/postgres/" + name), "missing PostgreSQL migration drizzle/postgres/" + name);
  }
  // The drizzle journal must list the same migrations in the same order —
  // two branches adding a "0002" each (PR #12 vs PR #13) is exactly the drift
  // this guards against.
  const journal = JSON.parse(readFileSync(root + "drizzle/meta/_journal.json", "utf8"));
  const tags = journal.entries.map((e) => e.tag);
  assert.deepEqual(tags, sqlite.map((n) => n.replace(/\.sql$/, "")), "drizzle journal drifted from the migration lists");
});
