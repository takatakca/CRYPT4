import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeContact, normalizePrivacy } from "../worker/forms.js";

const notice = "2026-12-07";

test("contact demo requires name and a valid email, keeps optional fields", () => {
  const ok = normalizeContact({
    kind: "demo", locale: "fr", accepted: true, notice,
    name: "Équipe Exemple", email: "demo@example.test",
    phone: "+1 (514) 555-0100", message: "Bonjour\nmerci",
  }, notice);
  assert.ok(ok);
  assert.equal(ok.kind, "demo");
  assert.equal(ok.name, "Équipe Exemple");
  assert.equal(ok.email, "demo@example.test");
  assert.equal(ok.phone, "+1 (514) 555-0100");
  assert.equal(ok.message, "Bonjour\nmerci");
  assert.equal(ok.secure_contact, "");
});

test("consultation keeps secure contact, services and source", () => {
  const ok = normalizeContact({
    kind: "consultation", locale: "en", accepted: true, notice,
    name: "Acme Inc", email: "ops@acme.test",
    secureContact: "Signal: +1 555 0100", services: "Pentest, EDR", source: "Referral",
    message: "Need a baseline assessment.",
  }, notice);
  assert.ok(ok);
  assert.equal(ok.secure_contact, "Signal: +1 555 0100");
  assert.equal(ok.services, "Pentest, EDR");
  assert.equal(ok.source, "Referral");
});

test("newsletter needs only a valid email", () => {
  const ok = normalizeContact({ kind: "newsletter", locale: "es", accepted: true, notice, email: "a@b.co" }, notice);
  assert.ok(ok);
  assert.equal(ok.name, "");
});

test("contact rejects bad consent, notice, locale, kind, email, phone and control chars", () => {
  const good = { kind: "demo", locale: "fr", accepted: true, notice, name: "Exemple", email: "a@b.co" };
  assert.equal(normalizeContact({ ...good, accepted: false }, notice), null);
  assert.equal(normalizeContact({ ...good, notice: "wrong" }, notice), null);
  assert.equal(normalizeContact({ ...good, locale: "de" }, notice), null);
  assert.equal(normalizeContact({ ...good, kind: "spam" }, notice), null);
  assert.equal(normalizeContact({ ...good, email: "not-an-email" }, notice), null);
  assert.equal(normalizeContact({ ...good, name: "x" }, notice), null); // too short
  assert.equal(normalizeContact({ ...good, phone: "12" }, notice), null); // too short for PHONE
  assert.equal(normalizeContact({ ...good, phone: "abc" }, notice), null);
  assert.equal(normalizeContact({ ...good, name: "Ex\u0000ample" }, notice), null);
  assert.equal(normalizeContact(null, notice), null);
  assert.equal(normalizeContact("x", notice), null);
  assert.equal(normalizeContact({ ...good, message: "x".repeat(4001) }, notice), null);
});

test("privacy request normalizes a right and email", () => {
  const ok = normalizePrivacy({ right: "deletion", locale: "fr", accepted: true, notice, email: "me@example.test", details: "Supprimer mes données." }, notice);
  assert.ok(ok);
  assert.equal(ok.right, "deletion");
  assert.equal(ok.email, "me@example.test");
  assert.equal(normalizePrivacy({ right: "other", locale: "fr", accepted: true, notice, email: "me@example.test" }, notice), null);
  assert.equal(normalizePrivacy({ right: "access", locale: "fr", accepted: false, notice, email: "me@example.test" }, notice), null);
  assert.equal(normalizePrivacy({ right: "access", locale: "fr", accepted: true, notice, email: "bad" }, notice), null);
});
