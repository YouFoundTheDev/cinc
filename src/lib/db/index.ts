import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import * as schema from "./schema";
import { DB_TMP, persistEnabled, registerSerializer } from "./persist";

// Pe Vercel sistemul de fișiere e doar-citire (în afară de /tmp): baza pre-populată la build (data/seed.db) se copiază în /tmp.
const onVercel = !!process.env.VERCEL && !process.env.DATABASE_PATH;
const dbPath = onVercel ? DB_TMP : path.resolve(process.env.DATABASE_PATH ?? "./data/cinc.db");

// Păstrăm conexiunea pe globalThis ca să supraviețuiască HMR în dev.
const g = globalThis as unknown as { __cincSqlite?: Database.Database };

function open() {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  if (onVercel && !fs.existsSync(dbPath)) fs.copyFileSync(path.resolve("./data/seed.db"), dbPath);
  const sqlite = new Database(dbPath);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  return sqlite;
}

export const sqlite = (g.__cincSqlite ??= open());
if (persistEnabled) registerSerializer(() => sqlite.serialize());
export const db = drizzle(sqlite, { schema });
export { schema };
