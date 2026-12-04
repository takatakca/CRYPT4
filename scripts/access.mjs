import { openDatabase } from "./sqlite.mjs";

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
    sql: "UPDATE memberships SET revoked_at=unixepoch()*1000 WHERE organization_id=? AND issuer=? AND subject=?",
  },
  "revoke-operator": {
    count: 2,
    sql: "UPDATE operators SET revoked_at=unixepoch()*1000 WHERE issuer=? AND subject=?",
  },
};
const operation = Object.hasOwn(actions, action) ? actions[action] : null;
const filename = process.env.CRYPT4_DATABASE;
if (!filename || !operation || args.length !== operation.count || args.some((value) => !value || value.length > 255)) {
  console.error("Set CRYPT4_DATABASE. Commands: organization <id> <name>; member <id> <issuer> <subject> <role>; operator <issuer> <subject>; revoke-member <id> <issuer> <subject>; revoke-operator <issuer> <subject>.");
  process.exit(2);
}

const database = openDatabase(filename);
try {
  const { changes } = database.prepare(operation.sql).bind(...args).run();
  console.log(changes === 1 ? "Access record updated." : "No matching access record.");
  process.exitCode = changes === 1 ? 0 : 1;
} finally {
  database.close();
}
