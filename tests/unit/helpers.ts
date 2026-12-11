import type Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

/** Creează tabelele din migrarea generată de drizzle-kit pentru baza de test (nu depinde de `db:push`). */
export function migrateForTests(sqlite: Database.Database) {
  const sqlFile = path.resolve("tests/unit/schema.sql");
  sqlite.exec(fs.readFileSync(sqlFile, "utf8"));
}
