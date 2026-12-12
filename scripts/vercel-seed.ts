// Rulat la build pe Vercel: creează schema + datele sintetice într-un singur fișier SQLite (data/seed.db),
// care se copiază în /tmp la prima cerere (vezi src/lib/db/index.ts). Fără HAPI FHIR pe Vercel.
import { execSync } from "node:child_process";
import fs from "node:fs";

async function main() {
  fs.mkdirSync("data", { recursive: true });
  for (const f of ["data/seed.db", "data/seed.db-wal", "data/seed.db-shm"]) fs.rmSync(f, { force: true });
  process.env.DATABASE_PATH = "./data/seed.db";
  execSync("pnpm exec drizzle-kit push --force", { stdio: "inherit", env: process.env });
  const { resetDemo } = await import("../src/lib/seed");
  const { sqlite } = await import("../src/lib/db");
  const r = await resetDemo();
  sqlite.pragma("wal_checkpoint(TRUNCATE)");
  sqlite.pragma("journal_mode = DELETE"); // un singur fișier, fără -wal
  sqlite.close();
  console.log(`✔ seed.db: ${r.patients} pacienți, ${r.referrals} trimiteri (FHIR: ${r.fhir})`);
  process.exit(0);
}
main().catch((e) => { console.error(e); process.exit(1); });
