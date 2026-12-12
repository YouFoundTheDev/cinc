import { createHash } from "node:crypto";
import { asc, desc, eq, sql } from "drizzle-orm";
import { db, ready, schema } from "./db";

/**
 * Jurnal de audit append-only, înlănțuit prin hash: fiecare intrare conține hash-ul celei precedente.
 *  - „append-only” e impus în baza de date prin triggere Postgres care resping UPDATE/DELETE (vezi db/ddl.ts);
 *  - integritatea se verifică recalculând toate hash-urile (verifyAuditChain).
 */
export const GENESIS = "0".repeat(64);

export type AuditInput = {
  actor: string;
  role: string;
  action: string; // ex. fisa.vizualizare, apel.initiat, mesaj_hl7.primit, rezumat.validat
  subject?: string | null; // ex. p-001 (nu stocăm CNP sau alte date de identificare directă)
  purpose: string; // în ce scop
  data?: string | null; // ce date (categorii), nu valori
};

export type AuditRow = { seq: number; ts: string; actor: string; role: string; action: string; subject: string | null; purpose: string; data: string | null; prev_hash: string; hash: string };

export function computeHash(r: Omit<AuditRow, "hash">): string {
  return createHash("sha256").update(JSON.stringify([r.seq, r.ts, r.actor, r.role, r.action, r.subject, r.purpose, r.data, r.prev_hash])).digest("hex");
}

const toRow = (r: typeof schema.auditLog.$inferSelect): AuditRow => ({
  seq: r.seq, ts: r.ts, actor: r.actor, role: r.role, action: r.action, subject: r.subject, purpose: r.purpose, data: r.data, prev_hash: r.prevHash, hash: r.hash,
});

const append = async (input: AuditInput): Promise<AuditRow> => {
  await ready;
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(7001)`); // serializează scrierile din toate instanțele (lanțul de hash)
    const [last] = await tx.select({ seq: schema.auditLog.seq, hash: schema.auditLog.hash }).from(schema.auditLog).orderBy(desc(schema.auditLog.seq)).limit(1);
    const base = {
      seq: (last?.seq ?? 0) + 1, ts: new Date().toISOString(), actor: input.actor, role: input.role, action: input.action,
      subject: input.subject ?? null, purpose: input.purpose, data: input.data ?? null, prev_hash: last?.hash ?? GENESIS,
    };
    const row: AuditRow = { ...base, hash: computeHash(base) };
    await tx.insert(schema.auditLog).values({
      seq: row.seq, ts: row.ts, actor: row.actor, role: row.role, action: row.action, subject: row.subject, purpose: row.purpose, data: row.data, prevHash: row.prev_hash, hash: row.hash,
    });
    return row;
  });
};

/** Adaugă o intrare. Nu aruncă: o eroare de audit nu trebuie să blocheze fluxul clinic, dar se raportează în log. Trebuie `await`-at. */
export async function audit(input: AuditInput): Promise<AuditRow | null> {
  try { return await append(input); } catch (e) { console.error("[audit] scriere eșuată:", (e as Error).message); return null; }
}

export type Verification = { ok: boolean; count: number; lastHash: string | null; brokenAt?: number; reason?: string };

export async function verifyAuditChain(): Promise<Verification> {
  await ready;
  const rows = (await db.select().from(schema.auditLog).orderBy(asc(schema.auditLog.seq))).map(toRow);
  let prev = GENESIS, expectedSeq = 1;
  for (const r of rows) {
    if (r.seq !== expectedSeq) return { ok: false, count: rows.length, lastHash: null, brokenAt: r.seq, reason: `Intrare lipsă sau ștearsă înainte de #${r.seq} (se aștepta #${expectedSeq})` };
    if (r.prev_hash !== prev) return { ok: false, count: rows.length, lastHash: null, brokenAt: r.seq, reason: `Legătura cu intrarea precedentă este ruptă la #${r.seq}` };
    const { hash, ...rest } = r;
    if (computeHash(rest) !== hash) return { ok: false, count: rows.length, lastHash: null, brokenAt: r.seq, reason: `Conținutul intrării #${r.seq} a fost modificat (hash-ul nu corespunde)` };
    prev = r.hash; expectedSeq++;
  }
  return { ok: true, count: rows.length, lastHash: rows.length ? rows[rows.length - 1].hash : GENESIS };
}

export async function listAudit(limit = 200): Promise<AuditRow[]> {
  await ready;
  return (await db.select().from(schema.auditLog).orderBy(desc(schema.auditLog.seq)).limit(limit)).map(toRow);
}

/**
 * DOAR PENTRU DEMO („Simulează alterarea”): modifică o intrare dezactivând temporar triggerul, ca să arate că verificarea
 * prinde manipularea. Salvează valoarea originală ca să o putem restabili.
 */
export async function tamperForDemo(): Promise<{ seq: number } | null> {
  await ready;
  const third = await db.select().from(schema.auditLog).orderBy(desc(schema.auditLog.seq)).limit(1).offset(2);
  const [first] = third.length ? third : await db.select().from(schema.auditLog).orderBy(asc(schema.auditLog.seq)).limit(1);
  if (!first) return null;
  await db.transaction(async (tx) => {
    await tx.execute(sql`alter table audit_log disable trigger audit_log_no_update`);
    await tx.update(schema.auditLog).set({ purpose: `${first.purpose} [ALTERAT]` }).where(eq(schema.auditLog.seq, first.seq));
    await tx.insert(schema.appState).values({ key: "tamper_backup", value: JSON.stringify({ seq: first.seq, purpose: first.purpose }) })
      .onConflictDoUpdate({ target: schema.appState.key, set: { value: JSON.stringify({ seq: first.seq, purpose: first.purpose }) } });
    await tx.execute(sql`alter table audit_log enable trigger audit_log_no_update`);
  });
  return { seq: first.seq };
}

export async function restoreTamper(): Promise<boolean> {
  await ready;
  const [b] = await db.select().from(schema.appState).where(eq(schema.appState.key, "tamper_backup"));
  if (!b) return false;
  const row = JSON.parse(b.value) as { seq: number; purpose: string };
  await db.transaction(async (tx) => {
    await tx.execute(sql`alter table audit_log disable trigger audit_log_no_update`);
    await tx.update(schema.auditLog).set({ purpose: row.purpose }).where(eq(schema.auditLog.seq, row.seq));
    await tx.delete(schema.appState).where(eq(schema.appState.key, "tamper_backup"));
    await tx.execute(sql`alter table audit_log enable trigger audit_log_no_update`);
  });
  return true;
}
