import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import * as schema from "./schema";

const dbPath = path.resolve(process.env.DATABASE_PATH ?? "./data/cinc.db");

// Păstrăm conexiunea pe globalThis ca să supraviețuiască HMR în dev.
const g = globalThis as unknown as { __cincSqlite?: Database.Database };

function open() {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const sqlite = new Database(dbPath);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  return sqlite;
}

export const sqlite = (g.__cincSqlite ??= open());
export const db = drizzle(sqlite, { schema });
export { schema };
