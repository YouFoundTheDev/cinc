import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { DDL } from "./ddl";
import * as schema from "./schema";

/**
 * Postgres. Cu `DATABASE_URL` (Supabase, prin pooler) → postgres-js; fără → PGlite (Postgres în proces, în `data/pglite`,
 * sau în memorie cu `PGLITE_DIR=memory://` — folosit de teste). Tot codul vorbește cu `db` (drizzle pg), asincron.
 */
export type DB = PgDatabase<PgQueryResultHKT, typeof schema>;

type Holder = { db: DB; ready: Promise<void> };
const g = globalThis as unknown as { __cincPg?: Holder };

function create(): Holder {
  const url = process.env.DATABASE_URL;
  if (url) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const postgres = require("postgres") as typeof import("postgres").default;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { drizzle } = require("drizzle-orm/postgres-js") as typeof import("drizzle-orm/postgres-js");
    const client = postgres(url, { prepare: false, max: 3, idle_timeout: 20, connect_timeout: 10 });
    return { db: drizzle(client, { schema }) as unknown as DB, ready: Promise.resolve() };
  }
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { PGlite } = require("@electric-sql/pglite") as typeof import("@electric-sql/pglite");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { drizzle } = require("drizzle-orm/pglite") as typeof import("drizzle-orm/pglite");
  const dir = process.env.PGLITE_DIR ?? "./data/pglite";
  if (!dir.startsWith("memory:")) require("node:fs").mkdirSync("./data", { recursive: true });
  const client = new PGlite(dir);
  const ready = client.exec(DDL).then(() => undefined);
  return { db: drizzle(client, { schema }) as unknown as DB, ready };
}

const holder = (g.__cincPg ??= create());
export const db: DB = holder.db;
/** Se rezolvă când schema e gata (PGlite). Pe Supabase schema există deja. */
export const ready: Promise<void> = holder.ready;
export { schema };
