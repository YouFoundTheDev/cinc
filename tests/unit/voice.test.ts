import { beforeEach, describe, expect, it } from "vitest";

process.env.SIM_SPEED = "0";
process.env.ELEVENLABS_API_KEY = "";
const BASE = new Date();
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

beforeEach(async () => {
  const { seedDatabase } = await import("@/lib/seed");
  (await seedDatabase(BASE));
  const { setClockOffsetDays } = await import("@/lib/time");
  (await setClockOffsetDays(14));
});

describe("server tools", () => {
  it("cauta_locuri_disponibile întoarce locuri viitoare la specialitatea trimiterii, cel mai devreme primul (ziua +19)", async () => {
    const { TOOLS } = await import("@/lib/voice/tools");
    const r = (await TOOLS.cauta_locuri_disponibile({ referral_id: "r-001" })) as { locuri: { slot_id: string; descriere: string }[] };
    expect(r.locuri.length).toBe(3);
    expect(r.locuri[0].slot_id).toBe("s-gas-19");
    expect(r.locuri[0].descriere).toContain("peste 5 zile");
  });

  it("programeaza mută trimiterea în „programată”, ocupă locul și refuză dublarea", async () => {
    const { TOOLS } = await import("@/lib/voice/tools");
    const { db, schema } = await import("@/lib/db");
    const ok = (await TOOLS.programeaza({ referral_id: "r-001", slot_id: "s-gas-19" }));
    expect(ok.succes).toBe(true);
    const ref = (await db.select().from(schema.referrals)).find((r) => r.id === "r-001")!;
    expect(ref.status).toBe("programata");
    expect(ref.scheduledPlace).toBe("Ambulatoriul Clinic Central");
    const again = (await TOOLS.programeaza({ referral_id: "r-002", slot_id: "s-gas-19" }));
    expect(again.succes).toBe(false);
  });

  it("noteaza_bariera normalizează tipul (cu sau fără diacritice)", async () => {
    const { normalizeBarrier } = await import("@/lib/voice/tools");
    expect(normalizeBarrier("lista de asteptare")).toBe("listă de așteptare");
    expect(normalizeBarrier("Transport")).toBe("transport");
    expect(normalizeBarrier("nu a inteles")).toBe("nu a înțeles");
    expect(normalizeBarrier("altceva")).toBe("alta");
  });

  it("escaladeaza_la_medic face trimiterea ROȘIE și o marchează escaladată", async () => {
    const { TOOLS } = await import("@/lib/voice/tools");
    const { getBoard } = await import("@/lib/referrals/queries");
    (await TOOLS.escaladeaza_la_medic({ referral_id: "r-002", motiv: "durere nouă" }));
    const item = (await getBoard()).items.find((i) => i.id === "r-002")!;
    expect(item.escalated).toBe(true);
    expect(item.alert.level).toBe("rosu");
  });

  it("endpoint-ul de tools cere secretul partajat", async () => {
    process.env.TOOLS_SHARED_SECRET = "s3cret";
    const { toolsAuthorized } = await import("@/lib/voice/auth");
    expect(toolsAuthorized(new Request("http://x", { headers: { "x-cinc-secret": "s3cret" } }))).toBe(true);
    expect(toolsAuthorized(new Request("http://x", { headers: { "x-cinc-secret": "gresit" } }))).toBe(false);
    expect(toolsAuthorized(new Request("http://x"))).toBe(false);
    delete process.env.TOOLS_SHARED_SECRET;
  });
});

describe("apel simulat (mock fără chei)", () => {
  it("fluxul complet: barieră → caută → programează → rezumat în fișă", async () => {
    const { startCall, getCall } = await import("@/lib/voice/calls");
    const { getPatientFile } = await import("@/lib/referrals/queries");
    const { call, note } = await startCall("r-001", { mode: "telefon" }); // fără chei → cade pe simulare
    expect(note).toContain("simulat");
    expect(call.mode).toBe("simulat");
    await wait(300);
    const done = (await getCall(call.id))!;
    expect(done.status).toBe("incheiat");
    expect(done.summary).toContain("listă de așteptare");
    expect(done.transcript!.length).toBeGreaterThan(8);
    expect(done.transcript![0].text).toContain("asistentul AI"); // se prezintă din prima replică
    const file = (await getPatientFile("p-001"))!.referrals[0];
    expect(file.status).toBe("programata");
    const types = file.events.map((e) => e.type);
    for (const t of ["apel_initiat", "bariera", "locuri_cautate", "programata", "apel_incheiat"]) expect(types).toContain(t);
    expect(file.alert.level).toBe("galben");
  });

  it("scenariul cu simptome predă cazul medicului, fără programare", async () => {
    const { startCall, getCall } = await import("@/lib/voice/calls");
    const { getBoard } = await import("@/lib/referrals/queries");
    const { call } = await startCall("r-001", { mode: "simulat", scenario: "escaladare" });
    await wait(300);
    expect((await getCall(call.id))!.status).toBe("incheiat");
    const item = (await getBoard()).items.find((i) => i.id === "r-001")!;
    expect(item.status).toBe("emisa");
    expect(item.escalated).toBe(true);
    expect(item.alert.level).toBe("rosu");
  });
});

describe("siguranță: apeluri reale doar către numărul demo", () => {
  it("un pacient sintetic NU este sunat pe telefon, ci simulat", async () => {
    process.env.DEMO_PATIENT_PHONE = "+40700000001";
    const { realContactAllowed } = await import("@/lib/voice/context");
    process.env.DEMO_PATIENT_PHONE_2 = "+40700000002";
    expect(realContactAllowed("+40700000001")).toBe(true);
    expect(realContactAllowed("+40 700 000 002")).toBe(true);
    expect(realContactAllowed("+40 700 000 001")).toBe(true);
    expect(realContactAllowed("+40700000101")).toBe(false);
    process.env.ELEVENLABS_API_KEY = "k"; process.env.ELEVENLABS_AGENT_ID = "a"; process.env.ELEVENLABS_AGENT_PHONE_NUMBER_ID = "p";
    const { startCall } = await import("@/lib/voice/calls");
    const { call, note } = await startCall("r-002", { mode: "telefon" }); // pacient sintetic, număr fictiv
    expect(call.mode).toBe("simulat");
    expect(note).toContain("nu sunăm persoane reale");
    process.env.ELEVENLABS_API_KEY = ""; delete process.env.ELEVENLABS_AGENT_ID; delete process.env.ELEVENLABS_AGENT_PHONE_NUMBER_ID;
  });
});

describe("unelte noi ale agentului (întrebări, reapelare, detalii)", () => {
  it("detalii_trimitere întoarce date exacte; noteaza_intrebare și solicita_reapelare apar în timeline", async () => {
    const { TOOLS } = await import("@/lib/voice/tools");
    const { getPatientFile } = await import("@/lib/referrals/queries");
    const d = (await TOOLS.detalii_trimitere({ referral_id: "r-001" })) as { succes: boolean; specialitate: string; zile_ramase: number; acte_necesare: string[] };
    expect(d.succes).toBe(true);
    expect(d.specialitate).toBe("Gastroenterologie");
    expect(d.zile_ramase).toBeGreaterThan(0);
    expect(d.acte_necesare.length).toBeGreaterThan(2);
    expect((await TOOLS.noteaza_intrebare({ referral_id: "r-001", intrebare: "Cât costă consultul?", urgenta: "astazi" })).succes).toBe(true);
    expect((await TOOLS.solicita_reapelare({ referral_id: "r-001", interval: "mâine după-amiază" })).succes).toBe(true);
    const ev = (await getPatientFile("p-001"))!.referrals[0].events;
    expect(ev.some((e) => e.type === "intrebare" && e.title.includes("AZI"))).toBe(true);
    expect(ev.some((e) => e.type === "reapelare" && (e.detail ?? "").includes("mâine"))).toBe(true);
  });
});

describe("Inbox pentru medic", () => {
  it("predările agentului apar în inbox, urgente primele; rezolvarea unei escaladări scoate alerta roșie", async () => {
    const { TOOLS } = await import("@/lib/voice/tools");
    const { getInbox, resolveInboxItem } = await import("@/lib/inbox");
    const { getBoard } = await import("@/lib/referrals/queries");
    (await TOOLS.noteaza_intrebare({ referral_id: "r-002", intrebare: "Pot lua pastila înainte de consult?", urgenta: "normala" }));
    (await TOOLS.escaladeaza_la_medic({ referral_id: "r-001", motiv: "dureri noi" }));
    (await TOOLS.solicita_reapelare({ referral_id: "r-003", interval: "mâine" }));
    let inbox = (await getInbox());
    expect(inbox.length).toBe(3);
    expect(inbox[0].kind).toBe("escaladare");
    expect(inbox[0].urgent).toBe(true);
    expect((await getBoard()).items.find((i) => i.id === "r-001")!.alert.code).toBe("escaladata");
    (await resolveInboxItem(Number(inbox[0].id.slice(2)), { name: "Dr. Test", role: "medic" }, "Am sunat pacienta"));
    inbox = (await getInbox());
    expect(inbox.length).toBe(2);
    expect(inbox.some((i) => i.kind === "escaladare")).toBe(false);
    expect((await getBoard()).items.find((i) => i.id === "r-001")!.alert.code).not.toBe("escaladata"); // rămâne roșu doar prin regula de 7 zile, nu prin predare
    await expect(resolveInboxItem(999999, { name: "x", role: "medic" })).rejects.toThrow();
  });
});

describe("plasă de siguranță: apelare scrisă ca text de model", () => {
  it("finishCall înregistrează întrebarea și curăță transcriptul", async () => {
    const { db, schema } = await import("@/lib/db");
    const { finishCall, getCall } = await import("@/lib/voice/calls");
    const { getPatientFile } = await import("@/lib/referrals/queries");
    await db.insert(schema.calls).values({ id: "c-leak", referralId: "r-003", patientId: (await db.select().from(schema.referrals)).find((r) => r.id === "r-003")!.patientId, mode: "telefon", status: "in_curs", conversationId: "conv_leak", startedAt: new Date().toISOString() });
    await finishCall("c-leak", { transcript: [
      { role: "pacient", text: "Mă mai dau cu crema?" },
      { role: "agent", text: "<call:default_api:noteaza_intrebare{intrebare:Pacientul întreabă dacă mai folosește crema.,urgenta:normala}" },
      { role: "agent", text: "Am notat întrebarea." },
    ] });
    const c = (await getCall("c-leak"))!;
    expect(c.status).toBe("incheiat");
    expect(c.transcript!.some((l) => l.text.includes("<call:"))).toBe(false);
    const pid = c.patientId;
    const ev = (await getPatientFile(pid))!.referrals.flatMap((r) => r.events);
    expect(ev.some((e) => e.type === "intrebare" && (e.detail ?? "").includes("crema"))).toBe(true);
    expect(ev.some((e) => e.title === "Notă recuperată din convorbire")).toBe(true);
  });
});
