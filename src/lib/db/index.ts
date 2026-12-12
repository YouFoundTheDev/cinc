import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { DDL } from "./ddl";
import * as schema from "./schema";

/**
 * Postgres. Cu `DATABASE_URL` (Supabase, prin pooler în modul SESIUNE, portul 5432 — modul tranzacție/6543 blochează interogările paralele ale postgres-js) → postgres-js; fără → PGlite (Postgres în proces, în `data/pglite`,
 * sau în memorie cu `PGLITE_DIR=memory://` — folosit de teste). Tot codul vorbește cu `db` (drizzle pg), asincron.
 */
export type DB = PgDatabase<PgQueryResultHKT, typeof schema>;

type Holder = { db: DB; ready: Promise<void> };
const g = globalThis as unknown as { __cincPg?: Holder };

function create(): Holder {
  const url = process.env.DATABASE_URL;
  if (url) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const pgMod = require("postgres") as { default?: typeof import("postgres").default } & typeof import("postgres").default;
    const postgres = (pgMod.default ?? pgMod) as typeof import("postgres").default;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { drizzle } = require("drizzle-orm/postgres-js") as typeof import("drizzle-orm/postgres-js");
    const client = postgres(url, { prepare: false, max: Number(process.env.DB_POOL_MAX ?? 3), idle_timeout: 20, connect_timeout: 10 });
    return { db: drizzle(client, { schema }) as unknown as DB, ready: Promise.resolve() };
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
