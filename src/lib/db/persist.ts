/**
 * Persistență pentru Vercel: sistemul de fișiere e efemer, deci snapshot-ul bazei SQLite (o singură bucată, ~150 KB)
 * se salvează în Supabase (tabela public.cinc_snapshot, doar cu cheia de server) și se restaurează la pornirea la rece.
 * Activ DOAR când există VERCEL + SUPABASE_URL + SUPABASE_SERVICE_KEY; local nu face nimic.
 */
import fs from "node:fs";
import { waitUntil } from "@vercel/functions";

const URL_ = process.env.SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_KEY;
export const persistEnabled = !!process.env.VERCEL && !!URL_ && !!KEY && !process.env.DATABASE_PATH;
export const DB_TMP = "/tmp/cinc.db";
const endpoint = () => `${URL_}/rest/v1/cinc_snapshot`;
const headers = () => ({ apikey: KEY!, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" });

const g = globalThis as unknown as { __cincPersist?: { dirty: boolean; saving: Promise<void> | null; saveFn?: () => Buffer } };
const st = (g.__cincPersist ??= { dirty: false, saving: null });

/** Rulat la pornirea la rece (instrumentation.ts), ÎNAINTE ca baza să fie deschisă. */
export async function restoreSnapshot(): Promise<"restaurat" | "gol" | "dezactivat" | "eroare"> {
  if (!persistEnabled || fs.existsSync(DB_TMP)) return fs.existsSync(DB_TMP) ? "restaurat" : "dezactivat";
  try {
    const res = await fetch(`${endpoint()}?id=eq.main&select=data_b64`, { headers: headers(), cache: "no-store", signal: AbortSignal.timeout(8000) });
    if (!res.ok) return "eroare";
    const rows = (await res.json()) as { data_b64: string }[];
    if (!rows[0]) return "gol"; // prima rulare → db/index.ts copiază seed.db
    fs.writeFileSync(DB_TMP, Buffer.from(rows[0].data_b64, "base64"));
    return "restaurat";
  } catch (e) {
    console.error("[persist] restaurare eșuată:", (e as Error).message);
    return "eroare";
  }
}

export function registerSerializer(fn: () => Buffer) { st.saveFn = fn; }

async function upload() {
  if (!st.saveFn) return;
  const data = st.saveFn();
  const res = await fetch(`${endpoint()}?on_conflict=id`, {
    method: "POST",
    headers: { ...headers(), Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({ id: "main", version: Date.now(), data_b64: data.toString("base64"), updated_at: new Date().toISOString() }),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) console.error("[persist] salvare eșuată:", res.status, (await res.text()).slice(0, 200));
}

async function flush() {
  await new Promise((r) => setTimeout(r, 200)); // grupează scrierile apropiate
  while (st.dirty) {
    st.dirty = false;
    try { await upload(); } catch (e) { console.error("[persist] salvare eșuată:", (e as Error).message); }
  }
}

/** Apelat după orice modificare (publish / audit). Cererea rămâne „vie” până se salvează (waitUntil). */
export function markDirty() {
  if (!persistEnabled) return;
  st.dirty = true;
  if (!st.saving) st.saving = flush().finally(() => { st.saving = null; });
  try { waitUntil(st.saving); } catch { /* în afara unei cereri */ }
}
