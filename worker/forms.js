// Pure validation/normalization for CRYPT4 public forms.
//
// No network, no database, no identity imports: this module stays dependency
// free so its behaviour can be unit tested directly (test/forms.test.js) even
// when npm packages are unavailable in the build environment. The worker wires
// these functions to storage and SMTP; the rules below are the single source of
// truth for what the public may submit.

export const LOCALES = ["fr", "en", "es"];
export const CONTACT_KINDS = ["demo", "consultation", "partner", "newsletter"];
export const PRIVACY_RIGHTS = ["access", "rectification", "deletion"];

const EMAIL = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/;
const PHONE = /^[0-9+().\-\s]{5,40}$/;
// Reject control and format characters, but allow tab / newline / carriage
// return inside free-text message fields.
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\p{Cf}]/u;
const CONTROL_SINGLE_LINE = /[\u0000-\u001f\u007f\p{Cf}]/u;

function cleanLine(value, { min = 0, max }) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed.length < min || trimmed.length > max) return null;
  if (CONTROL_SINGLE_LINE.test(trimmed)) return null;
  return trimmed;
}

function cleanText(value, { min = 0, max }) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed.length < min || trimmed.length > max) return null;
  if (CONTROL.test(trimmed)) return null;
  return trimmed;
}

function email(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed.length > 254 || !EMAIL.test(trimmed)) return null;
  return trimmed;
}

function base(input, notice) {
  if (input === null || typeof input !== "object" || Array.isArray(input)) return null;
  if (input.accepted !== true || input.notice !== notice) return null;
  if (!LOCALES.includes(input.locale)) return null;
  return true;
}

// A demo, consultation, partner or newsletter request. Returns a normalized
// record with every column the contact_requests table expects, or null when the
// payload is not acceptable. Only newsletter may omit a name; every other field
// is optional but length bounded.
export function normalizeContact(input, notice) {
  if (!base(input, notice)) return null;
  if (!CONTACT_KINDS.includes(input.kind)) return null;

  const record = {
    kind: input.kind,
    locale: input.locale,
    name: "",
    email: "",
    phone: "",
    secure_contact: "",
    services: "",
    source: "",
    message: "",
    notice,
  };

  const mail = email(input.email);
  if (!mail) return null;
  record.email = mail;

  if (input.kind !== "newsletter") {
    const name = cleanLine(input.name, { min: 2, max: 120 });
    if (!name) return null;
    record.name = name;
  } else if (input.name !== undefined && input.name !== "" && input.name !== null) {
    const name = cleanLine(input.name, { min: 0, max: 120 });
    if (name === null) return null;
    record.name = name;
  }

  const optionalLine = (field, max) => {
    const value = input[field];
    if (value === undefined || value === null || value === "") return "";
    const cleaned = cleanLine(value, { max });
    return cleaned;
  };
  const phone = optionalLine("phone", 40);
  if (phone === null) return null;
  if (phone && !PHONE.test(phone)) return null;
  record.phone = phone;

  const secure = optionalLine("secureContact", 120);
  if (secure === null) return null;
  record.secure_contact = secure;

  const services = optionalLine("services", 400);
  if (services === null) return null;
  record.services = services;

  const source = optionalLine("source", 120);
  if (source === null) return null;
  record.source = source;

  if (input.message === undefined || input.message === null || input.message === "") {
    record.message = "";
  } else {
    const message = cleanText(input.message, { max: 4000 });
    if (message === null) return null;
    record.message = message;
  }

  return record;
}

// A Québec Law 25 data-subject rights request (access, rectification, deletion).
export function normalizePrivacy(input, notice) {
  if (!base(input, notice)) return null;
  if (!PRIVACY_RIGHTS.includes(input.right)) return null;
  const mail = email(input.email);
  if (!mail) return null;
  let details = "";
  if (input.details !== undefined && input.details !== null && input.details !== "") {
    details = cleanText(input.details, { max: 4000 });
    if (details === null) return null;
  }
  return { right: input.right, locale: input.locale, email: mail, details, notice };
}
