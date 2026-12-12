import { beforeEach, describe, expect, it } from "vitest";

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
    const { db } = await import("@/lib/db");
    const { sql } = await import("drizzle-orm");
    await db.execute(sql`alter table audit_log disable trigger audit_log_no_delete`);
    await db.execute(sql`delete from audit_log`);
    await db.execute(sql`alter table audit_log enable trigger audit_log_no_delete`);
    await db.execute(sql`delete from app_state`);
  });
  const entry = (n: number) => ({ actor: "Dr. Test", role: "medic", action: "fisa.vizualizare", subject: `p-00${n}`, purpose: "Test", data: "Fișă" });

  it("fiecare intrare conține hash-ul celei precedente", async () => {
    const { audit, GENESIS } = await import("@/lib/audit");
    const a = (await audit(entry(1)))!, b = (await audit(entry(2)))!, c = (await audit(entry(3)))!;
    expect(a.prev_hash).toBe(GENESIS);
    expect(b.prev_hash).toBe(a.hash);
    expect(c.prev_hash).toBe(b.hash);
    expect([a.seq, b.seq, c.seq]).toEqual([1, 2, 3]);
  });

  it("verificarea trece pe un jurnal intact", async () => {
    const { audit, verifyAuditChain } = await import("@/lib/audit");
    for (let i = 1; i <= 5; i++) (await audit(entry(i)));
    expect((await verifyAuditChain())).toMatchObject({ ok: true, count: 5 });
  });

  it("append-only: UPDATE și DELETE sunt respinse de baza de date", async () => {
    const { audit } = await import("@/lib/audit");
    const { db } = await import("@/lib/db");
    const { sql } = await import("drizzle-orm");
    await audit(entry(1));
    // drivere diferite împachetează eroarea diferit: mesajul trigger-ului e în `message` sau în `cause`
    const msgOf = async (q: Promise<unknown>) => { try { await q; return ""; } catch (e) { const x = e as { message?: string; cause?: { message?: string } }; return `${x.message} ${x.cause?.message ?? ""}`; } };
    expect(await msgOf(Promise.resolve(db.execute(sql`UPDATE audit_log SET purpose = 'x'`)))).toMatch(/append-only/);
    expect(await msgOf(Promise.resolve(db.execute(sql`DELETE FROM audit_log`)))).toMatch(/append-only/);
  });

  it("alterarea unei intrări (ocolind triggerele) e detectată, cu indicarea intrării", async () => {
    const { audit, verifyAuditChain, tamperForDemo, restoreTamper } = await import("@/lib/audit");
    for (let i = 1; i <= 6; i++) (await audit(entry(i)));
    const t = (await tamperForDemo())!;
    const v = (await verifyAuditChain());
    expect(v.ok).toBe(false);
    expect(v.brokenAt).toBe(t.seq);
    expect(v.reason).toContain("modificat");
    expect((await restoreTamper())).toBe(true);
    expect((await verifyAuditChain()).ok).toBe(true);
  });

  it("ștergerea unei intrări din mijloc rupe lanțul (chiar dacă triggerul e ocolit)", async () => {
    const { audit, verifyAuditChain } = await import("@/lib/audit");
    const { db } = await import("@/lib/db");
    const { sql } = await import("drizzle-orm");
    for (let i = 1; i <= 4; i++) await audit(entry(i));
    await db.execute(sql`alter table audit_log disable trigger audit_log_no_delete`);
    await db.execute(sql`DELETE FROM audit_log WHERE seq = 2`);
    await db.execute(sql`alter table audit_log enable trigger audit_log_no_delete`);
    const v = (await verifyAuditChain());
    expect(v.ok).toBe(false);
    expect(v.reason).toContain("lipsă");
  });
});
