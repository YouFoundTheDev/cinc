import { beforeAll, describe, expect, it } from "vitest";

process.env.DATABASE_PATH = "./data/test-engine.db";
const BASE = new Date(Date.now());

describe("motor de alerte + ceas demo", () => {
  beforeAll(async () => {
    const { sqlite } = await import("@/lib/db");
    const { migrateForTests } = await import("./helpers");
    migrateForTests(sqlite);
    const { seedDatabase } = await import("@/lib/seed");
    seedDatabase(BASE);
    const { runAlertTick } = await import("@/lib/alerts-engine");
    runAlertTick({ silent: true });
  });

  it("la început nu e nicio alertă roșie", async () => {
    const { getBoard } = await import("@/lib/referrals/queries");
    expect(getBoard().counts.rosu).toBe(0);
  });

  it("+14 zile: trimiterea urgentă a dnei Ionescu devine ROȘIE, cu eveniment în timeline", async () => {
    const { setClockOffsetDays } = await import("@/lib/time");
    const { runAlertTick } = await import("@/lib/alerts-engine");
    const { getBoard, getPatientFile } = await import("@/lib/referrals/queries");
    setClockOffsetDays(14);
    const r = runAlertTick();
    expect(r.raised.find((x) => x.id === "r-001")?.level).toBe("rosu");
    const card = getBoard().items.find((i) => i.id === "r-001")!;
    expect(card.alert.level).toBe("rosu");
    expect(card.status).toBe("emisa");
    const ev = getPatientFile("p-001")!.referrals[0].events.filter((e) => e.type === "alerta");
    expect(ev.length).toBe(1);
    expect(ev[0].title).toContain("ROȘIE");
  });

  it("al doilea tick fără schimbări nu mai produce alerte duplicate", async () => {
    const { runAlertTick } = await import("@/lib/alerts-engine");
    expect(runAlertTick().raised.length).toBe(0);
  });

  it("biletele neprogramate expiră după 30 de zile", async () => {
    const { setClockOffsetDays } = await import("@/lib/time");
    const { runAlertTick } = await import("@/lib/alerts-engine");
    const { db, schema } = await import("@/lib/db");
    setClockOffsetDays(40);
    const r = runAlertTick();
    expect(r.expired).toContain("r-001");
    const row = db.select().from(schema.referrals).all().find((x) => x.id === "r-001")!;
    expect(row.status).toBe("expirata");
  });
});
