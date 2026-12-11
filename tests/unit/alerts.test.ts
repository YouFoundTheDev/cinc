import { describe, expect, it } from "vitest";
import { computeAlert, type AlertInput } from "@/lib/alerts";

const day = (n: number) => new Date(Date.UTC(2026, 11, 1 + n, 9, 0)).toISOString();
const NOW = new Date(day(0));
const mk = (o: Partial<AlertInput>): AlertInput => ({
  status: "emisa", priority: "normala", issuedAt: day(0), expiresAt: day(30), performedAt: null, ...o,
});
const at = (n: number, o: Partial<AlertInput>) => computeAlert(mk({ issuedAt: day(-n), expiresAt: day(30 - n), ...o }), NOW);

describe("ROȘU", () => {
  it("urgentă neprogramată după 7 zile", () => {
    expect(at(7, { priority: "urgenta" }).level).toBe("rosu");
    expect(at(14, { priority: "urgenta" }).level).toBe("rosu");
  });
  it("oncologică neprogramată după 7 zile", () => expect(at(8, { priority: "oncologica" }).level).toBe("rosu"));
  it("urgentă dar încă în primele 7 zile: nu e roșu", () => expect(at(6, { priority: "urgenta" }).level).toBe("none"));
  it("normală neprogramată nu devine roșie", () => expect(at(20, { priority: "normala" }).level).not.toBe("rosu"));
});

describe("GALBEN", () => {
  it("expiră în ≤5 zile fără programare", () => {
    expect(at(25, {}).level).toBe("galben");
    expect(at(24, {}).level).toBe("none");
  });
  it("efectuată fără scrisoare după 10 zile", () => {
    expect(at(30, { status: "efectuata", performedAt: day(-11) }).level).toBe("galben");
    expect(at(30, { status: "efectuata", performedAt: day(-10) }).level).toBe("none");
  });
  it("urgentă programată rămâne în urmărire (galben), normală programată nu", () => {
    expect(at(14, { status: "programata", priority: "urgenta" }).code).toBe("in_urmarire");
    expect(at(14, { status: "programata", priority: "normala" }).level).toBe("none");
  });
  it("roșul are prioritate față de galben", () => expect(at(26, { priority: "urgenta" }).level).toBe("rosu"));
});

describe("VERDE și ieșiri", () => {
  it("scrisoare primită = circuit închis", () => expect(at(50, { status: "scrisoare_primita" }).level).toBe("verde"));
  it("expirată și blocată nu sunt colorate", () => {
    expect(at(50, { status: "expirata" }).level).toBe("none");
    expect(at(5, { status: "blocata" }).level).toBe("none");
  });
});
