import assert from "node:assert/strict";
import { test } from "node:test";
import app from "../worker/index.js";
import { openDatabase } from "../scripts/sqlite.mjs";

const origin = "https://crypt4.example.test";

test("app serves the Spanish home, legal and commercial pages and negotiates the root", async () => {
  const db = openDatabase(":memory:");
  try {
    const env = { DB: db, INTAKE_ENABLED: "true" };

    const es = await app.fetch(new Request(origin + "/es/seguro/"), env);
    assert.equal(es.status, 200);
    assert.match(await es.text(), /<html lang="es"/);
    assert.match(es.headers.get("set-cookie") ?? "", /crypt4_lang=es/);

    const root = await app.fetch(new Request(origin + "/", { headers: { "accept-language": "es-ES,es;q=0.9" } }), env);
    assert.equal(root.status, 200);
    assert.match(await root.text(), /<html lang="es"/);

    const rootCookie = await app.fetch(new Request(origin + "/", { headers: { cookie: "crypt4_lang=en" } }), env);
    assert.match(await rootCookie.text(), /<html lang="en"/);

    const privacy = await app.fetch(new Request(origin + "/securise/confidentialite/"), env);
    assert.equal(privacy.status, 200);
    assert.match(await privacy.text(), /Pierre Lévesque/);

    const terms = await app.fetch(new Request(origin + "/en/secure/terms/"), env);
    assert.match(await terms.text(), /lawful purposes only/i);

    const plans = await app.fetch(new Request(origin + "/es/seguro/planes/"), env);
    assert.match(await plans.text(), /Respuesta a incidentes/);

    assert.equal((await app.fetch(new Request(origin + "/forms.js"), env)).status, 200);
  } finally {
    db.close();
  }
});

test("app routes a contact submission and a privacy request end to end", async () => {
  const db = openDatabase(":memory:");
  try {
    const env = { DB: db, INTAKE_ENABLED: "true" };
    const contact = await app.fetch(new Request(origin + "/v1/public/contact", {
      method: "POST",
      headers: { origin, "content-type": "application/json", "idempotency-key": crypto.randomUUID() },
      body: JSON.stringify({ kind: "demo", name: "Acme", email: "a@acme.test", phone: "+1 514 555 0100", message: "Hi", locale: "fr", accepted: true, notice: "2026-12-07" }),
    }), env);
    assert.equal(contact.status, 202);

    const privacy = await app.fetch(new Request(origin + "/v1/public/privacy-requests", {
      method: "POST",
      headers: { origin, "content-type": "application/json", "idempotency-key": crypto.randomUUID() },
      body: JSON.stringify({ right: "access", email: "a@acme.test", locale: "en", accepted: true, notice: "2026-12-07" }),
    }), env);
    assert.equal(privacy.status, 202);

    assert.equal(db.prepare("SELECT count(*) AS n FROM contact_requests").first().n, 1);
    assert.equal(db.prepare("SELECT count(*) AS n FROM privacy_requests").first().n, 1);
  } finally {
    db.close();
  }
});
