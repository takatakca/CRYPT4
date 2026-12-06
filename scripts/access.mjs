// Grants and revocations are applied out of band, never through the public API.
// PostgreSQL (production): set DATABASE_URL. SQLite (development): set CRYPT4_DATABASE.
const [action, ...args] = process.argv.slice(2);
const actions = {
  organization: {
    count: 2,
    sql: "INSERT INTO organizations (id, name, status) VALUES (?, ?, 'active')",
  },
  member: {
    count: 4,
    sql: "INSERT INTO memberships (organization_id, issuer, subject, role) VALUES (?, ?, ?, ?) " +
      "ON CONFLICT(organization_id, issuer, subject) DO UPDATE SET role=excluded.role, revoked_at=NULL",
  },
  operator: {
    count: 2,
    sql: "INSERT INTO operators (issuer, subject) VALUES (?, ?) " +
      "ON CONFLICT(issuer, subject) DO UPDATE SET revoked_at=NULL",
  },
  "revoke-member": {
    count: 3,
    stamp: true,
    sql: "UPDATE memberships SET revoked_at=? WHERE organization_id=? AND issuer=? AND subject=?",
  },
  "revoke-operator": {
    count: 2,
    stamp: true,
    sql: "UPDATE operators SET revoked_at=? WHERE issuer=? AND subject=?",
  },
};
const operation = Object.hasOwn(actions, action) ? actions[action] : null;
const url = process.env.DATABASE_URL;
const filename = process.env.CRYPT4_DATABASE;
if ((!url && !filename) || !operation || args.length !== operation.count || args.some((value) => !value || value.length > 255)) {
  console.error("Set DATABASE_URL (PostgreSQL) or CRYPT4_DATABASE (SQLite, development). Commands: organization <id> <name>; member <id> <issuer> <subject> <role>; operator <issuer> <subject>; revoke-member <id> <issuer> <subject>; revoke-operator <issuer> <subject>.");
  process.exit(2);
}

const database = url
  ? await (await import("./postgres.mjs")).openPostgres(url)
  : (await import("./sqlite.mjs")).openDatabase(filename);
try {
  const params = operation.stamp ? [Date.now(), ...args] : args;
  const { changes } = await database.prepare(operation.sql).bind(...params).run();
  console.log(changes === 1 ? "Access record updated." : "No matching access record.");
  process.exitCode = changes === 1 ? 0 : 1;
} finally {
  await database.close();
}
