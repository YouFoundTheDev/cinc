import { createHash } from "node:crypto";
import { sqlite } from "./db";
import { markDirty } from "./db/persist";

/**
 * Jurnal de audit append-only, înlănțuit prin hash: fiecare intrare conține hash-ul celei precedente.
 *  - „append-only” e impus în baza de date prin triggere care resping UPDATE/DELETE;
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

export function ensureAuditTriggers() {
  sqlite.exec(`
    CREATE TRIGGER IF NOT EXISTS audit_log_no_update BEFORE UPDATE ON audit_log
    BEGIN SELECT RAISE(ABORT, 'Jurnalul de audit este append-only: modificarea este interzisă'); END;
    CREATE TRIGGER IF NOT EXISTS audit_log_no_delete BEFORE DELETE ON audit_log
    BEGIN SELECT RAISE(ABORT, 'Jurnalul de audit este append-only: ștergerea este interzisă'); END;
  `);
}

const append = (input: AuditInput) => sqlite.transaction(() => {
  ensureAuditTriggers();
  const last = sqlite.prepare("SELECT seq, hash FROM audit_log ORDER BY seq DESC LIMIT 1").get() as { seq: number; hash: string } | undefined;
  const base = {
    seq: (last?.seq ?? 0) + 1, ts: new Date().toISOString(), actor: input.actor, role: input.role, action: input.action,
    subject: input.subject ?? null, purpose: input.purpose, data: input.data ?? null, prev_hash: last?.hash ?? GENESIS,
  };
  const row: AuditRow = { ...base, hash: computeHash(base) };
  sqlite.prepare("INSERT INTO audit_log (seq, ts, actor, role, action, subject, purpose, data, prev_hash, hash) VALUES (@seq, @ts, @actor, @role, @action, @subject, @purpose, @data, @prev_hash, @hash)").run(row);
  return row;
})();

/** Adaugă o intrare. Nu aruncă: o eroare de audit nu trebuie să blocheze fluxul clinic, dar se raportează în log. */
export function audit(input: AuditInput): AuditRow | null {
  try { const r = append(input); markDirty(); return r; } catch (e) { console.error("[audit] scriere eșuată:", (e as Error).message); return null; }
}

export type Verification = { ok: boolean; count: number; lastHash: string | null; brokenAt?: number; reason?: string };

export function verifyAuditChain(): Verification {
  const rows = sqlite.prepare("SELECT seq, ts, actor, role, action, subject, purpose, data, prev_hash, hash FROM audit_log ORDER BY seq ASC").all() as AuditRow[];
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

export function listAudit(limit = 200): AuditRow[] {
  return sqlite.prepare("SELECT seq, ts, actor, role, action, subject, purpose, data, prev_hash, hash FROM audit_log ORDER BY seq DESC LIMIT ?").all(limit) as AuditRow[];
}

/**
 * DOAR PENTRU DEMO („Simulează alterarea”): modifică o intrare ocolind triggerele, ca să arate că verificarea prinde manipularea.
 * Salvează valoarea originală ca să o putem restabili.
 */
export function tamperForDemo(): { seq: number } | null {
  const row = sqlite.prepare("SELECT seq, purpose FROM audit_log ORDER BY seq DESC LIMIT 1 OFFSET 2").get() as { seq: number; purpose: string } | undefined
    ?? sqlite.prepare("SELECT seq, purpose FROM audit_log ORDER BY seq ASC LIMIT 1").get() as { seq: number; purpose: string } | undefined;
  if (!row) return null;
  sqlite.transaction(() => {
    sqlite.exec("DROP TRIGGER IF EXISTS audit_log_no_update");
    sqlite.prepare("UPDATE audit_log SET purpose = ? WHERE seq = ?").run(`${row.purpose} [ALTERAT]`, row.seq);
    sqlite.prepare("INSERT INTO app_state (key, value) VALUES ('tamper_backup', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(JSON.stringify(row));
    ensureAuditTriggers();
  })();
  return { seq: row.seq };
}

export function restoreTamper(): boolean {
  const b = sqlite.prepare("SELECT value FROM app_state WHERE key = 'tamper_backup'").get() as { value: string } | undefined;
  if (!b) return false;
  const row = JSON.parse(b.value) as { seq: number; purpose: string };
  sqlite.transaction(() => {
    sqlite.exec("DROP TRIGGER IF EXISTS audit_log_no_update");
    sqlite.prepare("UPDATE audit_log SET purpose = ? WHERE seq = ?").run(row.purpose, row.seq);
    sqlite.prepare("DELETE FROM app_state WHERE key = 'tamper_backup'").run();
    ensureAuditTriggers();
  })();
  return true;
}
