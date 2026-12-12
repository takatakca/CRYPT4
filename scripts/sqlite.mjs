import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";

export function openDatabase(filename) {
  const db = new DatabaseSync(filename);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;");
  db.exec("BEGIN IMMEDIATE");
  try {
    const migrations = ["0000_intake.sql", "0001_workspace.sql", "0002_commerce.sql", "0003_intake_rate_limit.sql", "0004_org_admin.sql", "0005_org_alerts.sql"];
    const version = db.prepare("PRAGMA user_version").get().user_version;
    if (version > migrations.length) throw new Error("Database schema is newer than the application");
    for (const filename of migrations.slice(version)) {
      db.exec(readFileSync(new URL("../drizzle/" + filename, import.meta.url), "utf8"));
    }
    db.exec("PRAGMA user_version = " + migrations.length);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    db.close();
    throw error;
  }
  return {
    prepare(sql) {
      const statement = db.prepare(sql);
      return {
        bind(...params) {
          return {
            run: () => statement.run(...params),
            first: () => statement.get(...params),
            all: () => ({ results: statement.all(...params) }),
          };
        },
        first: () => statement.get(),
      };
    },
    close: () => db.close(),
  };
}
