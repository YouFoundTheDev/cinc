import { and, eq } from "drizzle-orm";
import { db, schema } from "../db";
import { audit } from "../audit";
import { publish } from "../events/bus";
import { fhirTransaction, type FhirResource } from "../fhir/client";
import { medicationStatementResources } from "../fhir/seed-bundle";
import { ageOn } from "../format";
import { addEvent, changeReferralStatus } from "../referrals/service";
import { nowDemo } from "../time";
import { mapDischarge, mapLetter, PENDING_TAG, type Link } from "./fhir";
import { buildAck, extract, Hl7Error, parseHl7, validate, type Issue, type Parsed } from "./parser";
import { serviceToSpecialty } from "./samples";
import { summarize, type SummaryResult } from "./summary";

type Referral = typeof schema.referrals.$inferSelect;
export type IngestResult = {
  messageId: string;
  ack: string;
  valid: boolean;
  errors: string[];
  referralId: string | null;
  /** se termină când rezumatul (Claude) este gata; ACK-ul nu îl așteaptă */
  summaryDone: Promise<void>;
};

const open = ["emisa", "programata", "efectuata"] as const;

function resolveReferral(p: Parsed, patientId: string): Referral | null {
  if (p.referralRef) {
    const id = `r-${p.referralRef.replace(/^sr-/, "")}`;
    const r = db.select().from(schema.referrals).where(eq(schema.referrals.id, id)).get();
    if (r && r.patientId === patientId) return r;
  }
  const spec = p.visit ? serviceToSpecialty(p.visit.service) : null;
  const rows = db.select().from(schema.referrals).where(eq(schema.referrals.patientId, patientId)).all()
    .filter((r) => (open as readonly string[]).includes(r.status) && (!spec || r.specialty === spec));
  return rows.sort((a, b) => b.issuedAt.localeCompare(a.issuedAt))[0] ?? null;
}

async function pushFhir(resources: FhirResource[]): Promise<string> {
  if (process.env.CINC_DISABLE_FHIR) return "dezactivat";
  try {
    await fhirTransaction(resources.map((r) => ({ method: "PUT" as const, url: `${r.resourceType}/${r.id}`, resource: r })));
    return "ok";
  } catch (e) {
    return `indisponibil (${(e as Error).message.slice(0, 80)})`;
  }
}

/** Primește un mesaj HL7 v2: parsare, validare, creare resurse FHIR, actualizare circuit. Întoarce ACK. */
export async function ingestHl7(raw: string): Promise<IngestResult> {
  const receivedAt = nowDemo().toISOString();
  const id = `h-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  const done = Promise.resolve();

  let parsed: Parsed | null = null;
  let issues: Issue[] = [];
  let message;
  try {
    message = parseHl7(raw);
    parsed = extract(message);
    issues = validate(message, parsed);
  } catch (e) {
    issues = [{ code: "PARSE", message: e instanceof Hl7Error ? e.message : `Eroare de parsare: ${(e as Error).message}` }];
  }

  // identificare pacient + trimitere (cu verificarea identității: nume și data nașterii trebuie să corespundă)
  let patient: typeof schema.patients.$inferSelect | undefined;
  let referral: Referral | null = null;
  if (parsed && !issues.length) {
    patient = db.select().from(schema.patients).where(eq(schema.patients.cnp, parsed.patient.cnp)).get();
    if (!patient) issues.push({ code: "PID-3", message: `Pacient necunoscut (identificator ${parsed.patient.cnp})`, segment: "PID" });
    else {
      const sameName = patient.lastName.toLowerCase() === parsed.patient.lastName.toLowerCase() && patient.firstName.toLowerCase() === parsed.patient.firstName.toLowerCase();
      const sameBirth = patient.birthDate.replace(/-/g, "") === parsed.patient.birthDate.slice(0, 8);
      if (!sameName || !sameBirth) issues.push({ code: "PID-5", message: "Numele sau data nașterii nu corespund pacientului identificat prin CNP — mesaj respins pentru siguranță", segment: "PID" });
      else {
        referral = resolveReferral(parsed, patient.id);
        if (!referral) issues.push({ code: "REF", message: "Nu există o trimitere deschisă pentru acest pacient și această specialitate", segment: "PV1" });
      }
    }
  }

  const errors = issues.map((i) => `${i.code}: ${i.message}`);
  if (issues.length || !parsed || !patient || !referral || !message) {
    db.insert(schema.hl7Messages).values({
      id, referralId: referral?.id ?? null, messageType: parsed?.type ?? "necunoscut", raw: raw.replace(/\r/g, "\n").trim(),
      receivedAt, valid: false, errors, status: "respins",
    }).run();
    if (patient) addEvent({ referralId: referral?.id ?? null, patientId: patient.id, type: "mesaj_hl7", actor: "Conector HL7", title: "Mesaj HL7 respins la validare", detail: errors.join(" · ") });
    audit({ actor: "Conector HL7", role: "sistem", action: "mesaj_hl7.respins", subject: patient?.id ?? null, purpose: "Mesaj HL7 respins la validare", data: `${parsed?.type ?? "necunoscut"} · ${errors.length} erori` });
    publish({ kind: "hl7.received", data: { messageId: id, valid: false } });
    return { messageId: id, ack: buildAck(parsed ?? { controlId: "", sendingApp: "", sendingFacility: "" }, false, errors[0] ?? "Mesaj invalid"), valid: false, errors, referralId: referral?.id ?? null, summaryDone: done };
  }

  const ctx = { referralId: referral.id, patientId: patient.id };
  const isLetter = parsed.type !== "ADT^A03";
  const mapped = isLetter ? mapLetter(parsed, ctx) : mapDischarge(parsed, ctx);
  const fhirStatus = await pushFhir(mapped.resources);

  db.insert(schema.hl7Messages).values({
    id, referralId: referral.id, messageType: parsed.type, raw: message.raw, receivedAt, valid: true, errors: [],
    fhirBundle: { resourceType: "Bundle", type: "collection", entry: mapped.resources.map((resource) => ({ resource })) },
    links: mapped.links as unknown as Record<string, unknown>[],
    status: isLetter ? "in_asteptare" : "validat", validatedBy: isLetter ? null : "automat (mesaj de externare)", validatedAt: isLetter ? null : receivedAt,
  }).run();

  addEvent({
    referralId: referral.id, patientId: patient.id, type: "mesaj_hl7", actor: "Conector HL7",
    title: isLetter ? `Scrisoare medicală primită (${parsed.type}) — de validat` : `Mesaj de externare primit (${parsed.type})`,
    detail: `${mapped.resources.length} resurse FHIR create (${mapped.resources.map((r) => r.resourceType).filter((v, i, a) => a.indexOf(v) === i).join(", ")}) · HAPI: ${fhirStatus}`,
    payload: { messageId: id, type: parsed.type },
  });

  // serviciul a fost efectuat: trimiterea iese din circuit în PIAS → trece pe „efectuată”
  if (referral.status === "emisa" || referral.status === "programata") {
    changeReferralStatus(referral.id, {
      to: "efectuata", actor: "Conector HL7", eventType: "efectuata", title: "Serviciu efectuat",
      detail: parsed.visit?.discharge ? `Externare raportată de specialist (${parsed.visit.service})` : undefined,
      patch: { performedAt: (parsed.visit?.discharge ?? parsed.visit?.admit ?? new Date()).toISOString() },
    });
  }
  audit({ actor: "Conector HL7", role: "sistem", action: "mesaj_hl7.primit", subject: patient.id, purpose: isLetter ? "Primire scrisoare medicală de la specialist" : "Primire mesaj de externare de la specialist", data: `${parsed.type} · ${mapped.resources.length} resurse FHIR` });
  publish({ kind: "hl7.received", referralId: referral.id, patientId: patient.id, data: { messageId: id, valid: true, type: parsed.type } });

  let summaryDone = done;
  if (isLetter) {
    summaryDone = (async () => {
      // diagnosticele (DG1) vin de obicei în mesajul de externare; le preluăm din ADT-ul aceleiași trimiteri
      let withDx = parsed;
      if (!parsed.diagnoses.length) {
        const prior = db.select().from(schema.hl7Messages).where(and(eq(schema.hl7Messages.referralId, referral.id), eq(schema.hl7Messages.messageType, "ADT^A03"), eq(schema.hl7Messages.valid, true))).all();
        const dx = prior.flatMap((m) => { try { return extract(parseHl7(m.raw)).diagnoses; } catch { return []; } });
        withDx = { ...parsed, diagnoses: dx };
      }
      const result = await summarize(withDx, {
        age: ageOn(patient.birthDate, nowDemo()), sex: patient.sex, specialty: referral.specialty, reason: referral.reason,
        cabinetMeds: patient.medications, cabinetConditions: patient.conditions,
      });
      db.update(schema.hl7Messages).set({ summary: result as unknown as Record<string, unknown> }).where(eq(schema.hl7Messages.id, id)).run();
      publish({ kind: "hl7.updated", referralId: referral.id, patientId: patient.id, data: { messageId: id } });
    })();
  }

  return { messageId: id, ack: buildAck(parsed, true, "Mesaj acceptat"), valid: true, errors: [], referralId: referral.id, summaryDone };
}

export function getMessage(id: string) {
  return db.select().from(schema.hl7Messages).where(eq(schema.hl7Messages.id, id)).get() ?? null;
}

/** Medicul validează rezumatul: se actualizează fișa, FHIR, iar circuitul se închide. */
export async function validateLetter(id: string, who: { name: string }) {
  const msg = getMessage(id);
  if (!msg || !msg.valid || !msg.referralId) throw new Error("Mesaj inexistent");
  if (msg.status !== "in_asteptare") throw new Error("Mesajul nu mai așteaptă validare");
  const result = msg.summary as unknown as SummaryResult | null;
  if (!result) throw new Error("Rezumatul nu este încă gata");
  const referral = db.select().from(schema.referrals).where(eq(schema.referrals.id, msg.referralId)).get()!;
  const patient = db.select().from(schema.patients).where(eq(schema.patients.id, referral.patientId)).get()!;
  const now = nowDemo().toISOString();

  // 1) fișa din cabinet: medicație + afecțiuni, după calculul determinist (nu după textul liber al modelului)
  const oldMeds = patient.medications;
  const meds = [...oldMeds];
  const stoppedIdx = new Set<number>();
  const msg_ = result.changes.medicatie ?? [];
  const letter = extract(parseHl7(msg.raw));
  for (const ch of msg_) {
    const idx = meds.findIndex((m) => m.name.toLowerCase().split(" ")[0] === ch.medicament.toLowerCase().split(" ")[0]);
    const line = letter.letter?.meds.find((m) => m.name === ch.medicament);
    if (ch.schimbare === "oprit" && idx >= 0) { stoppedIdx.add(oldMeds.findIndex((m) => m.name === meds[idx].name)); meds.splice(idx, 1); }
    else if (ch.schimbare === "modificat" && idx >= 0) { stoppedIdx.add(oldMeds.findIndex((m) => m.name === meds[idx].name)); meds[idx] = { name: meds[idx].name, dose: line?.dose ?? ch.nou ?? meds[idx].dose, schedule: line?.schedule ?? meds[idx].schedule }; }
    else if (ch.schimbare === "inceput" || (ch.schimbare === "modificat" && idx < 0)) meds.push({ name: ch.medicament, dose: line?.dose ?? ch.nou ?? "", schedule: line?.schedule ?? ch.detalii });
  }
  const conditions = [...patient.conditions];
  for (const d of result.changes.diagnostice) if (d.nou) conditions.push(`${d.denumire}${d.cod ? ` (${d.cod})` : ""}`);
  db.update(schema.patients).set({ medications: meds, conditions }).where(eq(schema.patients.id, patient.id)).run();

  // 2) FHIR: resursele primite devin confirmate; declarațiile vechi de medicație oprite/modificate se opresc
  const all = db.select().from(schema.hl7Messages).where(and(eq(schema.hl7Messages.referralId, referral.id), eq(schema.hl7Messages.valid, true))).all();
  const confirmed: FhirResource[] = [];
  for (const m of all) {
    for (const e of ((m.fhirBundle as { entry?: { resource: FhirResource }[] } | null)?.entry ?? [])) {
      const r = structuredClone(e.resource) as FhirResource & { meta?: { tag?: { code: string }[] }; verificationStatus?: unknown; docStatus?: string };
      r.meta = { ...r.meta, tag: (r.meta?.tag ?? []).filter((t) => t.code !== PENDING_TAG.code) };
      if (r.resourceType === "Condition") r.verificationStatus = { coding: [{ system: "http://terminology.hl7.org/CodeSystem/condition-ver-status", code: "confirmed" }] };
      if (r.resourceType === "DocumentReference") r.docStatus = "final";
      confirmed.push(r);
    }
  }
  for (const i of stoppedIdx) {
    if (i < 0) continue;
    const ms = medicationStatementResources(patient)[i];
    if (ms) confirmed.push({ ...ms, status: "stopped" });
  }
  const fhirStatus = await pushFhir(confirmed);

  // 3) mesaj, evenimente, circuit închis (ServiceRequest → completed, Task → completed prin sincronizare)
  db.update(schema.hl7Messages).set({ status: "validat", validatedBy: who.name, validatedAt: now }).where(eq(schema.hl7Messages.id, id)).run();
  addEvent({
    referralId: referral.id, patientId: patient.id, type: "validata", actor: who.name,
    title: "Rezumatul „Ce s-a schimbat” a fost validat",
    detail: `Fișa actualizată: ${result.changes.medicatie.length} modificări de medicație${result.changes.diagnostice.some((d) => d.nou) ? ", diagnostic nou" : ""} · HAPI: ${fhirStatus}`,
    payload: { messageId: id, source: result.source },
  });
  const sent = referral.issuedAt;
  changeReferralStatus(referral.id, {
    to: "scrisoare_primita", actor: who.name, eventType: "scrisoare_primita",
    title: "Circuit închis — scrisoarea medicală a ajuns la medicul de familie", detail: "ServiceRequest și Task marcate ca finalizate în FHIR",
    patch: { letterReceivedAt: now },
  });
  const days = Math.max(0, Math.round((+new Date(now) - +new Date(sent)) / 86_400_000));
  publish({ kind: "circuit.closed", referralId: referral.id, patientId: patient.id, data: { patientName: `${patient.firstName} ${patient.lastName}`, specialty: referral.specialty, days } });
  return { referralId: referral.id, patientId: patient.id, days };
}

export function rejectLetter(id: string, who: { name: string }, reason?: string) {
  const msg = getMessage(id);
  if (!msg || !msg.referralId) throw new Error("Mesaj inexistent");
  const ref = db.select().from(schema.referrals).where(eq(schema.referrals.id, msg.referralId)).get()!;
  db.update(schema.hl7Messages).set({ status: "respins", validatedBy: who.name, validatedAt: nowDemo().toISOString() }).where(eq(schema.hl7Messages.id, id)).run();
  addEvent({ referralId: ref.id, patientId: ref.patientId, type: "validata", actor: who.name, title: "Rezumatul a fost respins de medic", detail: reason ?? "Scrisoarea rămâne de clarificat cu specialistul" });
  publish({ kind: "hl7.updated", referralId: ref.id, patientId: ref.patientId, data: { messageId: id } });
}

export type { Link };
