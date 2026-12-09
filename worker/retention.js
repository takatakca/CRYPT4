// Law 25 data-minimization: destroy durable request records once they pass the
// retention window. The privacy policy promises data is "destroyed per our
// retention schedule"; this makes that real.
//
// The RETENTION DURATION is the owner's (Matt's) decision, set via the
// CRYPT4_RETENTION_DAYS environment variable. When it is unset or invalid,
// purging is DISABLED (no row is ever deleted) — this module never invents a
// retention policy. Transient tables (sessions, login_attempts, intake_attempts)
// have their own purges elsewhere and are untouched here.
//
// No jose / network imports, so this is unit-testable directly.

// Durable tables holding submitted personal information, keyed by epoch-ms
// created_at. Fixed whitelist — never interpolate user input into the SQL.
const TABLES = ["intake", "contact_requests", "privacy_requests"];

export function retentionDays(env) {
  const raw = env?.CRYPT4_RETENTION_DAYS;
  if (raw === undefined || raw === null || raw === "") return null;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1 || n > 3650) return null;
  return n;
}

// Delete rows older than the configured window from each durable table.
// Returns { configured:false } when no (valid) window is set, otherwise
// { configured:true, days, cutoff, deleted:{ <table>: count } }.
export async function purgeExpired(env, now = Date.now()) {
  const days = retentionDays(env);
  if (days === null || !env?.DB) return { configured: false, deleted: {} };
  const cutoff = now - days * 86400000;
  const deleted = {};
  for (const table of TABLES) {
    // Count first (portable across the SQLite/PostgreSQL adapters and the
    // minimal wrapper), then delete.
    const row = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM " + table + " WHERE created_at <= ?"
    ).bind(cutoff).first();
    const n = Number(row?.n ?? 0);
    if (n > 0) {
      await env.DB.prepare("DELETE FROM " + table + " WHERE created_at <= ?").bind(cutoff).run();
    }
    deleted[table] = n;
  }
  return { configured: true, days, cutoff, deleted };
}
