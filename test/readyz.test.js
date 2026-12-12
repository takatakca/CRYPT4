import assert from "node:assert/strict";
import { test } from "node:test";
import app from "../worker/index.js";
import { openDatabase } from "../scripts/sqlite.mjs";

const origin = "https://crypt4.example.test";

test("readyz is ready with the full schema and not-ready when any migrated table is missing", async (t) => {
  const db = openDatabase(":memory:");
  t.after(() => db.close());
  const env = { DB: db };

  assert.equal((await app.fetch(new Request(origin + "/readyz"), env)).status, 200);
  assert.equal((await app.fetch(new Request(origin + "/readyz"), {})).status, 503);

  // Each table below is created by a migration the deploy must have applied.
  // Dropping any one simulates that migration not running, and /readyz must 503.
  for (const table of ["contact_requests", "privacy_requests", "intake_attempts", "invitations", "org_audit", "org_alerts"]) {
    const scratch = openDatabase(":memory:");
    scratch.prepare("DROP TABLE " + table).bind().run();
    assert.equal(
      (await app.fetch(new Request(origin + "/readyz"), { DB: scratch })).status,
      503,
      "readyz should report not-ready when " + table + " is missing",
    );
    scratch.close();
  }
});
