import { describe, expect, it, beforeAll } from "vitest";
import { isValidCnp } from "@/lib/cnp";


describe("CNP sintetic", () => {
  it("toate CNP-urile generate au cifra de control INVALIDĂ", async () => {
    const { PATIENTS } = await import("@/lib/seed/data");
    const { syntheticCnp } = await import("@/lib/cnp");
    PATIENTS.forEach((p, i) => {
      const cnp = syntheticCnp(p.sex, p.birthDate, 40, 100 + i);
      expect(cnp).toMatch(/^\d{13}$/);
      expect(isValidCnp(cnp)).toBe(false);
    });
  });
});

describe("seed SQLite", () => {
  beforeAll(async () => {
    const { seedDatabase } = await import("@/lib/seed");
    (await seedDatabase(new Date("2026-12-01T09:00:00Z")));
  });

  it("are ~40 de pacienți și scenariul Elena Ionescu (64 ani)", async () => {
    const { db, schema } = await import("@/lib/db");
    const patients = (await db.select().from(schema.patients));
    expect(patients.length).toBe(40);
    const elena = patients.find((p) => p.lastName === "Ionescu" && p.firstName === "Elena")!;
    expect(elena).toBeTruthy();
    expect(new Date("2026-12-01").getFullYear() - Number(elena.birthDate.slice(0, 4))).toBe(64);
    const ref = (await db.select().from(schema.referrals)).find((r) => r.patientId === elena.id)!;
    expect(ref.specialty).toBe("Gastroenterologie");
    expect(ref.priority).toBe("urgenta");
    expect(ref.status).toBe("emisa");
    expect(ref.scheduledAt).toBeNull();
  });

  it("biletul expiră la 30 de zile de la emitere", async () => {
    const { db, schema } = await import("@/lib/db");
    for (const r of (await db.select().from(schema.referrals))) {
      expect((+new Date(r.expiresAt) - +new Date(r.issuedAt)) / 86_400_000).toBe(30);
    }
  });

  it("există un loc de gastroenterologie în ziua +19", async () => {
    const { db, schema } = await import("@/lib/db");
    const slot = (await db.select().from(schema.slots)).find((s) => s.id === "s-gas-19")!;
    expect(slot.specialty).toBe("Gastroenterologie");
    expect(Math.round((+new Date(slot.startsAt) - +new Date("2026-12-01T09:00:00Z")) / 86_400_000)).toBe(19);
  });
});
