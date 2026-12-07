import assert from "node:assert/strict";
import { test } from "node:test";
import app from "../worker/index.js";
import { openDatabase } from "../scripts/sqlite.mjs";

const origin = "https://crypt4.example.test";

test("readyz is ready with the full schema and not-ready when a 0002 table is missing", async (t) => {
  const db = openDatabase(":memory:");
  t.after(() => db.close());
  const env = { DB: db };

  assert.equal((await app.fetch(new Request(origin + "/readyz"), env)).status, 200);
  assert.equal((await app.fetch(new Request(origin + "/readyz"), {})).status, 503);

  // Simulate a deployment where migration 0002 did not apply.
  db.prepare("DROP TABLE contact_requests").bind().run();
  assert.equal((await app.fetch(new Request(origin + "/readyz"), env)).status, 503);
});
