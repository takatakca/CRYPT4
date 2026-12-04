import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";

export function openDatabase(filename) {
  const db = new DatabaseSync(filename);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;");
  db.exec("BEGIN IMMEDIATE");
  try {
    if (db.prepare("PRAGMA user_version").get().user_version === 0) {
      db.exec(readFileSync(new URL("../drizzle/0000_intake.sql", import.meta.url), "utf8"));
      db.exec("PRAGMA user_version = 1");
    }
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
          };
        },
        first: () => statement.get(),
      };
    },
    close: () => db.close(),
  };
}
