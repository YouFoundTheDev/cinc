// Aplică schema Postgres (idempotent) pe baza din DATABASE_URL (Supabase). Local/teste folosesc PGlite și o aplică singure.
import "dotenv/config";
import pg from "pg";
import { DDL } from "../src/lib/db/ddl";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) { console.error("DATABASE_URL lipsește (Supabase). Local nu e nevoie de db:setup — PGlite își creează schema singur."); process.exit(1); }
  const pool = new pg.Pool({ connectionString: url, max: 1, ssl: { rejectUnauthorized: false } });
  await pool.query(DDL);
  // Supabase expune tabelele din `public` prin API-ul REST: activăm RLS fără politici → accesibile doar prin conexiunea serverului.
  for (const t of ["users","patients","referrals","events","slots","calls","hl7_messages","audit_log","app_state","live_events","fhir_resources"]) await pool.query(`alter table public.${t} enable row level security`);
  const { rows: [{ n }] } = await pool.query("select count(*)::int as n from information_schema.tables where table_schema = 'public'");
  console.log(`✔ schema aplicată (${n} tabele în public)`);
  await pool.end();
}
main().catch((e) => { console.error(e); process.exit(1); });
