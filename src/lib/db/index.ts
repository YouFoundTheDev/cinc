import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { DDL } from "./ddl";
import * as schema from "./schema";

/**
 * Postgres. Cu `DATABASE_URL` (Supabase, prin pooler în modul tranzacție, portul 6543) → node-postgres (`pg`); fără → PGlite (Postgres în proces, în `data/pglite`,
 * sau în memorie cu `PGLITE_DIR=memory://` — folosit de teste). Tot codul vorbește cu `db` (drizzle pg), asincron.
 */
export type DB = PgDatabase<PgQueryResultHKT, typeof schema>;

type Holder = { db: DB; ready: Promise<void> };
const g = globalThis as unknown as { __cincPg?: Holder };

function create(): Holder {
  const url = process.env.DATABASE_URL;
  if (url) {
    // node-postgres: singurul driver testat stabil prin pooler-ul Supabase în modul tranzacție (6543) — postgres-js se bloca la interogări paralele.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Pool } = require("pg") as typeof import("pg");
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { drizzle } = require("drizzle-orm/node-postgres") as typeof import("drizzle-orm/node-postgres");
    const pool = new Pool({ connectionString: url, max: Number(process.env.DB_POOL_MAX ?? 3), idleTimeoutMillis: 10_000, connectionTimeoutMillis: 10_000, ssl: { rejectUnauthorized: false } });
    pool.on("error", (e) => console.warn("[db] conexiune pierdută:", e.message));
    return { db: drizzle(pool, { schema }) as unknown as DB, ready: Promise.resolve() };
  }
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { PGlite } = require("@electric-sql/pglite") as typeof import("@electric-sql/pglite");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { drizzle } = require("drizzle-orm/pglite") as typeof import("drizzle-orm/pglite");
  const dir = process.env.PGLITE_DIR ?? "./data/pglite";
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  if (!dir.startsWith("memory:")) require("node:fs").mkdirSync("./data", { recursive: true });
  const client = new PGlite(dir);
  const ready = client.exec(DDL).then(() => undefined);
  return { db: drizzle(client, { schema }) as unknown as DB, ready };
}

/** Deschidem conexiunea abia la prima utilizare (build-ul Next importă modulele în mai mulți workeri; PGlite e single-process). */
const holder = () => (g.__cincPg ??= create());
export const db: DB = new Proxy({} as DB, {
  get: (_t, prop) => {
    const target = holder().db as unknown as Record<string | symbol, unknown>;
    const v = target[prop];
    return typeof v === "function" ? (v as (...a: unknown[]) => unknown).bind(target) : v;
  },
});
/** Se rezolvă când schema e gata (PGlite). Pe Supabase schema există deja. Awaitable, dar leneș. */
export const ready: PromiseLike<void> = { then: (res, rej) => holder().ready.then(res, rej) };
export { schema };
