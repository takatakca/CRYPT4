import assert from "node:assert/strict";
import { test } from "node:test";
import { commerceRoute, negotiateLocale } from "../worker/commerce.js";
import { openDatabase } from "../scripts/sqlite.mjs";

const origin = "https://crypt4.example.test";
const headers = { "Cache-Control": "no-store" };
function json(status, payload, extra = {}) {
  return new Response(JSON.stringify(payload), { status, headers: { ...headers, "Content-Type": "application/json; charset=utf-8", ...extra } });
}
const run = (env, path, options = {}) => commerceRoute(new Request(origin + path, options), env, json, headers);

function contactBody(over = {}) {
  return JSON.stringify({
    kind: "consultation", name: "Acme Inc", email: "ops@acme.test", phone: "+1 514 555 0100",
    secureContact: "Signal: +1 555 0100", services: "Pentest", source: "Referral", message: "Baseline please",
    locale: "fr", accepted: true, notice: "2026-12-07", ...over,
  });
}
function post(env, path, body, key, requestOrigin = origin) {
  return run(env, path, { method: "POST", headers: { origin: requestOrigin, "content-type": "application/json", "idempotency-key": key }, body });
}

test("legal and commercial pages render in all three locales with Pierre Lévesque and cookie", async () => {
  const db = openDatabase(":memory:");
  try {
    const env = { DB: db, INTAKE_ENABLED: "true" };
    const privacy = await run(env, "/securise/confidentialite/");
    assert.equal(privacy.status, 200);
    const html = await privacy.text();
    assert.match(html, /<html lang="fr"/);
    assert.match(html, /Pierre Lévesque/);
    assert.match(privacy.headers.get("set-cookie"), /crypt4_lang=fr/);
    assert.match(html, /témoins essentiels/); // cookie-consent banner present
    assert.match(html, /data-cookie-ok/);

    const terms = await run(env, "/en/secure/terms/");
    assert.equal(terms.status, 200);
    assert.match(await terms.text(), /lawful purposes only/i);

    const plans = await run(env, "/es/seguro/planes/");
    assert.equal(plans.status, 200);
    const es = await plans.text();
    assert.match(es, /<html lang="es"/);
    assert.match(es, /Respuesta a incidentes/);

    const demo = await run(env, "/securise/demo/");
    assert.match(await demo.text(), /name="phone"/);

    assert.equal((await run(env, "/forms.js")).status, 200);
    assert.equal(await run(env, "/nope/"), null);
    assert.equal((await run(env, "/securise/offres/", { method: "POST" })).status, 405);
  } finally {
    db.close();
  }
});

test("offers page shows the owner-set plan prices in all locales, env overrides", async () => {
  const db = openDatabase(":memory:");
  try {
    const env = { DB: db, INTAKE_ENABLED: "true" };
    // Owner-set prices (Matt, 2026-12-07): 3 months $1,000/month; 6 months $5,000 total.
    const fr = await (await run(env, "/securise/offres/")).text();
    assert.match(fr, /1 000 \$ par mois/);
    assert.match(fr, /5 000 \$ pour 6 mois/);
    const en = await (await run(env, "/en/secure/plans/")).text();
    assert.match(en, /\$1,000 per month/);
    assert.match(en, /\$5,000 for 6 months/);
    const es = await (await run(env, "/es/seguro/planes/")).text();
    assert.match(es, /1 000 \$ al mes/);
    assert.match(es, /5 000 \$ por 6 meses/);
    // Env vars still override the defaults.
    const custom = await (await run({ ...env, CRYPT4_PLAN_3M_PRICE: "750 $", CRYPT4_PLAN_6M_PRICE: "4 000 $" }, "/securise/offres/")).text();
    assert.match(custom, /750 \$/);
    assert.match(custom, /4 000 \$/);
    assert.doesNotMatch(custom, /1 000 \$ par mois/);
  } finally {
    db.close();
  }
});

test("contact endpoint stores, is idempotent, and enforces origin/consent", async () => {
  const db = openDatabase(":memory:");
  try {
    const env = { DB: db, INTAKE_ENABLED: "true" };
    const key = crypto.randomUUID();
    const first = await post(env, "/v1/public/contact", contactBody(), key);
    assert.equal(first.status, 202);
    const receipt = (await first.json()).receipt;
    const retry = await post(env, "/v1/public/contact", contactBody(), key);
    assert.equal(retry.status, 200);
    assert.equal((await retry.json()).receipt, receipt);
    const conflict = await post(env, "/v1/public/contact", contactBody({ message: "different" }), key);
    assert.equal(conflict.status, 409);

    assert.equal((await post(env, "/v1/public/contact", contactBody(), crypto.randomUUID(), "https://evil.test")).status, 403);
    assert.equal((await post(env, "/v1/public/contact", contactBody({ email: "bad" }), crypto.randomUUID())).status, 400);
    assert.equal((await post(env, "/v1/public/contact", JSON.stringify({ kind: "newsletter", email: "n@b.co", locale: "en", accepted: true, notice: "2026-12-07" }), crypto.randomUUID())).status, 202);

    const disabled = { DB: db, INTAKE_ENABLED: "false" };
    assert.equal((await post(disabled, "/v1/public/contact", contactBody(), crypto.randomUUID())).status, 503);

    const total = db.prepare("SELECT count(*) AS n FROM contact_requests").first().n;
    assert.equal(total, 2); // one consultation + one newsletter
  } finally {
    db.close();
  }
});

test("privacy endpoint stores a rights request", async () => {
  const db = openDatabase(":memory:");
  try {
    const env = { DB: db, INTAKE_ENABLED: "true" };
    const body = JSON.stringify({ right: "deletion", email: "me@acme.test", details: "please delete", locale: "fr", accepted: true, notice: "2026-12-07" });
    const res = await post(env, "/v1/public/privacy-requests", body, crypto.randomUUID());
    assert.equal(res.status, 202);
    const row = db.prepare("SELECT request_right, status FROM privacy_requests").first();
    assert.equal(row.request_right, "deletion");
    assert.equal(row.status, "received");
  } finally {
    db.close();
  }
});

test("locale negotiation prefers cookie then Accept-Language", () => {
  assert.equal(negotiateLocale(new Request("https://x.test/", { headers: { cookie: "crypt4_lang=es" } })), "es");
  assert.equal(negotiateLocale(new Request("https://x.test/", { headers: { "accept-language": "en-CA,en;q=0.9" } })), "en");
  assert.equal(negotiateLocale(new Request("https://x.test/", { headers: { "accept-language": "es-ES" } })), "es");
  assert.equal(negotiateLocale(new Request("https://x.test/")), "fr");
});
