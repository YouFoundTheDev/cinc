import { beforeEach, describe, expect, it } from "vitest";

process.env.DATABASE_PATH = "./data/test-hl7.db";
process.env.ANTHROPIC_API_KEY = ""; // fără cheie → rezumat local (deterministic)
process.env.HL7_DEMO_GAP_MS = "0";
const BASE = new Date();

beforeEach(async () => {
  const { sqlite } = await import("@/lib/db");
  const { migrateForTests } = await import("./helpers");
  migrateForTests(sqlite);
  const { seedDatabase } = await import("@/lib/seed");
  seedDatabase(BASE);
  const { setClockOffsetDays } = await import("@/lib/time");
  setClockOffsetDays(21);
  // scenariul: agentul a programat-o la ziua +19
  const { TOOLS } = await import("@/lib/voice/tools");
  TOOLS.programeaza({ referral_id: "r-001", slot_id: "s-gas-19" });
});

describe("parser HL7 v2", () => {
  it("citește separatorii, segmentele și câmpurile (MSH-9, PID-3, PV1-45, DG1-3)", async () => {
    const { buildDischargeMessages } = await import("@/lib/hl7/samples");
    const { parseHl7, extract, validate } = await import("@/lib/hl7/parser");
    const { adt } = buildDischargeMessages("r-001");
    const m = parseHl7(adt);
    expect(m.segments.map((s) => s.name)).toEqual(["MSH", "EVN", "PID", "PV1", "DG1", "ZBT"]);
    const p = extract(m);
    expect(p.type).toBe("ADT^A03");
    expect(p.patient.lastName).toBe("Ionescu");
    expect(p.diagnoses[0]).toMatchObject({ code: "K63.5", text: "Polip al colonului" });
    expect(p.visit?.discharge).toBeInstanceOf(Date);
    expect(p.referralRef).toBe("sr-001");
    expect(validate(m, p)).toEqual([]);
  });

  it("raportează erori clare: tip neacceptat, PID lipsă, dată de externare lipsă", async () => {
    const { parseHl7, extract, validate } = await import("@/lib/hl7/parser");
    const bad = "MSH|^~\\&|A|B|C|D|20261231100000||ORM^O01|X1|P|2.5\rPV1|1|O\r";
    const m = parseHl7(bad);
    const codes = validate(m, extract(m)).map((i) => i.code);
    expect(codes).toContain("MSH-9");
    expect(codes).toContain("PID");
    const adt = "MSH|^~\\&|A|B|C|D|20261231100000||ADT^A03|X2|P|2.5\rPID|1||123^^^CNP||Ionescu^Elena||19620314|F\rPV1|1|O\r";
    const m2 = parseHl7(adt);
    expect(validate(m2, extract(m2)).map((i) => i.code)).toEqual(expect.arrayContaining(["PV1-45", "DG1"]));
  });

  it("refuză un mesaj fără MSH", async () => {
    const { parseHl7 } = await import("@/lib/hl7/parser");
    expect(() => parseHl7("PID|1||x")).toThrow();
  });
});

describe("conector HL7 → FHIR", () => {
  it("mesaj invalid → ACK AE, nimic nu se schimbă", async () => {
    const { ingestHl7 } = await import("@/lib/hl7/ingest");
    const r = await ingestHl7("MSH|^~\\&|A|B|C|D|20261231100000||ADT^A03|BAD1|P|2.5\rPID|1||999^^^CNP||X^Y||19000101|F\rPV1|1|O|||||||||||||||||||||||||||||||||||||||||||||20261231100000\rDG1|1||K00^Test^I10\r");
    expect(r.valid).toBe(false);
    expect(r.ack).toContain("MSA|AE");
    const { getBoard } = await import("@/lib/referrals/queries");
    expect(getBoard().items.find((i) => i.id === "r-001")!.status).toBe("programata");
  });

  it("identitate nepotrivită (CNP corect, alt nume) → respins pentru siguranță", async () => {
    const { buildDischargeMessages } = await import("@/lib/hl7/samples");
    const { ingestHl7 } = await import("@/lib/hl7/ingest");
    const { adt } = buildDischargeMessages("r-001");
    const r = await ingestHl7(adt.replace("Ionescu^Elena", "Altcineva^Persoana"));
    expect(r.valid).toBe(false);
    expect(r.errors.join(" ")).toContain("nu corespund");
  });

  it("scenariul complet: ADT → efectuată; MDM → resurse FHIR + rezumat; validare → circuit închis", async () => {
    const { buildDischargeMessages } = await import("@/lib/hl7/samples");
    const { ingestHl7, getMessage, validateLetter } = await import("@/lib/hl7/ingest");
    const { getBoard, getPatientFile } = await import("@/lib/referrals/queries");
    const { db, schema } = await import("@/lib/db");
    const { adt, mdm } = buildDischargeMessages("r-001");

    const a = await ingestHl7(adt);
    expect(a.valid).toBe(true);
    expect(a.ack).toContain("MSA|AA");
    let card = getBoard().items.find((i) => i.id === "r-001")!;
    expect(card.status).toBe("efectuata");
    const types = (getMessage(a.messageId)!.fhirBundle as { entry: { resource: { resourceType: string } }[] }).entry.map((e) => e.resource.resourceType);
    expect(types).toEqual(["Encounter", "Condition"]);

    const b = await ingestHl7(mdm);
    await b.summaryDone;
    const msg = getMessage(b.messageId)!;
    expect(msg.status).toBe("in_asteptare");
    const res = (msg.fhirBundle as { entry: { resource: { resourceType: string; id: string } }[] }).entry.map((e) => e.resource.resourceType);
    expect(res).toEqual(["DocumentReference", "MedicationStatement", "MedicationStatement", "MedicationStatement"]);
    expect((msg.links as { resource: string }[]).length).toBe(4);

    const summary = msg.summary as unknown as { source: string; changes: { medicatie: { medicament: string; schimbare: string }[]; diagnostice: { nou: boolean }[] }; consistency: { ok: boolean } };
    expect(summary.source).toBe("local");
    expect(summary.consistency.ok).toBe(true);
    const ch = Object.fromEntries(summary.changes.medicatie.map((m) => [m.medicament, m.schimbare]));
    expect(ch).toEqual({ Pantoprazol: "inceput", "Aspirină": "oprit", "Atorvastatină": "modificat" });
    expect(summary.changes.diagnostice[0].nou).toBe(true);

    // încă nu e verde: așteaptă medicul
    card = getBoard().items.find((i) => i.id === "r-001")!;
    expect(card.alert.level).not.toBe("verde");

    const closed = await validateLetter(b.messageId, { name: "Dr. Mihaela Dumitrescu" });
    expect(closed.referralId).toBe("r-001");
    card = getBoard().items.find((i) => i.id === "r-001")!;
    expect(card.status).toBe("scrisoare_primita");
    expect(card.alert.level).toBe("verde");

    const p = db.select().from(schema.patients).all().find((x) => x.id === "p-001")!;
    const names = p.medications.map((m) => m.name);
    expect(names).toContain("Pantoprazol");
    expect(names).not.toContain("Aspirină");
    expect(p.medications.find((m) => m.name === "Atorvastatină")!.dose).toBe("40 mg");
    expect(p.conditions.some((c) => c.includes("K63.5"))).toBe(true);

    const evTypes = getPatientFile("p-001")!.referrals[0].events.map((e) => e.type);
    for (const t of ["mesaj_hl7", "efectuata", "validata", "scrisoare_primita"]) expect(evTypes).toContain(t);
    await expect(validateLetter(b.messageId, { name: "x" })).rejects.toThrow();
  });

  it("schema JSON structurată pentru Claude se construiește (zodOutputFormat)", async () => {
    const { SummarySchema, SUMMARY_MODEL } = await import("@/lib/hl7/summary");
    const { zodOutputFormat } = await import("@anthropic-ai/sdk/helpers/zod");
    const f = zodOutputFormat(SummarySchema);
    expect(f.type).toBe("json_schema");
    expect(SUMMARY_MODEL).toBe("claude-sonnet-5-5");
  });
});
