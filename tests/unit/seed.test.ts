import { describe, expect, it, beforeAll } from "vitest";
import { isValidCnp } from "@/lib/cnp";

process.env.DATABASE_PATH = "./data/test-seed.db";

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
    const { sqlite } = await import("@/lib/db");
    const { migrateForTests } = await import("./helpers");
    migrateForTests(sqlite);
    const { seedDatabase } = await import("@/lib/seed");
    seedDatabase(new Date("2026-12-01T09:00:00Z"));
  });

  it("are ~40 de pacienți și scenariul Elena Ionescu (64 ani)", async () => {
    const { db, schema } = await import("@/lib/db");
    const patients = db.select().from(schema.patients).all();
    expect(patients.length).toBe(40);
    const elena = patients.find((p) => p.lastName === "Ionescu" && p.firstName === "Elena")!;
    expect(elena).toBeTruthy();
    expect(new Date("2026-12-01").getFullYear() - Number(elena.birthDate.slice(0, 4))).toBe(64);
    const ref = db.select().from(schema.referrals).all().find((r) => r.patientId === elena.id)!;
    expect(ref.specialty).toBe("Gastroenterologie");
    expect(ref.priority).toBe("urgenta");
    expect(ref.status).toBe("emisa");
    expect(ref.scheduledAt).toBeNull();
  });

  it("biletul expiră la 30 de zile de la emitere", async () => {
    const { db, schema } = await import("@/lib/db");
    for (const r of db.select().from(schema.referrals).all()) {
      expect((+new Date(r.expiresAt) - +new Date(r.issuedAt)) / 86_400_000).toBe(30);
    }
  });

  it("există un loc de gastroenterologie în ziua +19", async () => {
    const { db, schema } = await import("@/lib/db");
    const slot = db.select().from(schema.slots).all().find((s) => s.id === "s-gas-19")!;
    expect(slot.specialty).toBe("Gastroenterologie");
    expect(Math.round((+new Date(slot.startsAt) - +new Date("2026-12-01T09:00:00Z")) / 86_400_000)).toBe(19);
  });
});
