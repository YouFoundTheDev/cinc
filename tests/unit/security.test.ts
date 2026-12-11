import { beforeEach, describe, expect, it } from "vitest";

process.env.DATABASE_PATH = "./data/test-security.db";
process.env.SESSION_SECRET = "test-secret";

describe("sesiuni semnate", () => {
  it("token valid se verifică; alterat sau expirat se respinge", async () => {
    const { createSessionToken, verifySessionToken, SESSION_TTL_SECS } = await import("@/lib/auth/session");
    const t = createSessionToken({ u: "medic", n: "Dr. X", r: "medic" });
    expect(verifySessionToken(t)?.r).toBe("medic");
    const [p, sig] = t.split(".");
    const forged = Buffer.from(JSON.stringify({ u: "asistent", n: "As. Y", r: "medic", exp: 9999999999 })).toString("base64url");
    expect(verifySessionToken(`${forged}.${sig}`)).toBeNull();
    expect(verifySessionToken(`${p}.${sig}x`)).toBeNull();
    expect(verifySessionToken(t, Date.now() + (SESSION_TTL_SECS + 5) * 1000)).toBeNull();
    expect(verifySessionToken(undefined)).toBeNull();
  });

  it("parolele se verifică; implicit de dezvoltare dacă lipsesc din .env", async () => {
    const { checkCredentials } = await import("@/lib/auth/users");
    expect(checkCredentials("medic", "medic-demo")?.role).toBe("medic");
    expect(checkCredentials("asistent", "asistent-demo")?.role).toBe("asistent");
    expect(checkCredentials("medic", "gresita")).toBeNull();
    expect(checkCredentials("nimeni", "x")).toBeNull();
  });
});

describe("jurnal de audit înlănțuit prin hash", () => {
  beforeEach(async () => {
    const { sqlite } = await import("@/lib/db");
    const { migrateForTests } = await import("./helpers");
    migrateForTests(sqlite);
    sqlite.exec("DROP TRIGGER IF EXISTS audit_log_no_update; DROP TRIGGER IF EXISTS audit_log_no_delete; DELETE FROM audit_log; DELETE FROM app_state;");
    const a = await import("@/lib/audit");
    a.ensureAuditTriggers();
  });
  const entry = (n: number) => ({ actor: "Dr. Test", role: "medic", action: "fisa.vizualizare", subject: `p-00${n}`, purpose: "Test", data: "Fișă" });

  it("fiecare intrare conține hash-ul celei precedente", async () => {
    const { audit, GENESIS } = await import("@/lib/audit");
    const a = audit(entry(1))!, b = audit(entry(2))!, c = audit(entry(3))!;
    expect(a.prev_hash).toBe(GENESIS);
    expect(b.prev_hash).toBe(a.hash);
    expect(c.prev_hash).toBe(b.hash);
    expect([a.seq, b.seq, c.seq]).toEqual([1, 2, 3]);
  });

  it("verificarea trece pe un jurnal intact", async () => {
    const { audit, verifyAuditChain } = await import("@/lib/audit");
    for (let i = 1; i <= 5; i++) audit(entry(i));
    expect(verifyAuditChain()).toMatchObject({ ok: true, count: 5 });
  });

  it("append-only: UPDATE și DELETE sunt respinse de baza de date", async () => {
    const { audit } = await import("@/lib/audit");
    const { sqlite } = await import("@/lib/db");
    audit(entry(1));
    expect(() => sqlite.prepare("UPDATE audit_log SET purpose = 'x'").run()).toThrow(/append-only/);
    expect(() => sqlite.prepare("DELETE FROM audit_log").run()).toThrow(/append-only/);
  });

  it("alterarea unei intrări (ocolind triggerele) e detectată, cu indicarea intrării", async () => {
    const { audit, verifyAuditChain, tamperForDemo, restoreTamper } = await import("@/lib/audit");
    for (let i = 1; i <= 6; i++) audit(entry(i));
    const t = tamperForDemo()!;
    const v = verifyAuditChain();
    expect(v.ok).toBe(false);
    expect(v.brokenAt).toBe(t.seq);
    expect(v.reason).toContain("modificat");
    expect(restoreTamper()).toBe(true);
    expect(verifyAuditChain().ok).toBe(true);
  });

  it("ștergerea unei intrări din mijloc rupe lanțul (chiar dacă triggerul e ocolit)", async () => {
    const { audit, verifyAuditChain } = await import("@/lib/audit");
    const { sqlite } = await import("@/lib/db");
    for (let i = 1; i <= 4; i++) audit(entry(i));
    sqlite.exec("DROP TRIGGER audit_log_no_delete; DELETE FROM audit_log WHERE seq = 2;");
    const v = verifyAuditChain();
    expect(v.ok).toBe(false);
    expect(v.reason).toContain("lipsă");
  });
});
