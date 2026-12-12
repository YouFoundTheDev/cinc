import { db, schema } from "../db";
import { CABINET } from "../seed/data";
import type { FhirResource } from "./client";

export const SYNTH_TAG = { system: "urn:cinc:etichete", code: "SINTETIC", display: "Date sintetice — hackathon" };
export const CNP_SYSTEM = "urn:cinc:cnp-sintetic";

const sr = (rid: string) => `sr-${rid.slice(2)}`;
const tk = (rid: string) => `t-${rid.slice(2)}`;
export const fhirIds = { sr, tk, patient: (pid: string) => pid };

export const TASK_STATUS: Record<string, { code: string; ro: string }> = {
  emisa: { code: "requested", ro: "Emisă" },
  programata: { code: "accepted", ro: "Programată" },
  efectuata: { code: "in-progress", ro: "Efectuată" },
  scrisoare_primita: { code: "completed", ro: "Scrisoare primită" },
  expirata: { code: "failed", ro: "Expirată" },
  blocata: { code: "on-hold", ro: "Blocată" },
};

const SR_STATUS: Record<string, string> = {
  emisa: "active", programata: "active", efectuata: "active",
  scrisoare_primita: "completed", expirata: "revoked", blocata: "on-hold",
};

export function patientResource(p: typeof schema.patients.$inferSelect): FhirResource {
  return {
    resourceType: "Patient", id: p.id, meta: { tag: [SYNTH_TAG] },
    identifier: [{ system: CNP_SYSTEM, value: p.cnp }],
    active: true,
    name: [{ use: "official", family: p.lastName, given: [p.firstName] }],
    telecom: [{ system: "phone", value: p.phone, use: "mobile" }],
    gender: p.sex === "F" ? "female" : "male",
    birthDate: p.birthDate,
    address: [{ city: p.city, country: "RO" }],
    generalPractitioner: [{ reference: `Practitioner/${CABINET.doctorId}` }],
  };
}

export function serviceRequestResource(r: typeof schema.referrals.$inferSelect): FhirResource {
  return {
    resourceType: "ServiceRequest", id: sr(r.id), meta: { tag: [SYNTH_TAG] },
    status: SR_STATUS[r.status], intent: "order",
    priority: r.priority === "normala" ? "routine" : r.priority === "urgenta" ? "urgent" : "asap",
    category: [{ text: "Bilet de trimitere către specialist" }],
    code: { text: `Consult de specialitate — ${r.specialty}` },
    subject: { reference: `Patient/${r.patientId}` },
    authoredOn: r.issuedAt,
    requester: { reference: `Practitioner/${CABINET.doctorId}` },
    occurrencePeriod: { start: r.issuedAt, end: r.expiresAt },
    reasonCode: [{ text: r.reason }],
    ...(r.priority === "oncologica" ? { note: [{ text: "Trimitere cu suspiciune oncologică" }] } : {}),
  };
}

export function taskResource(r: typeof schema.referrals.$inferSelect): FhirResource {
  const st = TASK_STATUS[r.status];
  return {
    resourceType: "Task", id: tk(r.id), meta: { tag: [SYNTH_TAG] },
    status: st.code, businessStatus: { text: st.ro }, intent: "order",
    code: { text: "Circuit închis: trimitere → scrisoare medicală" },
    description: `Urmărire trimitere ${r.specialty}`,
    focus: { reference: `ServiceRequest/${sr(r.id)}` },
    for: { reference: `Patient/${r.patientId}` },
    authoredOn: r.issuedAt, lastModified: r.updatedAt,
    requester: { reference: `Practitioner/${CABINET.doctorId}` },
    owner: { reference: `Practitioner/${CABINET.doctorId}` },
    restriction: { period: { end: r.expiresAt } },
  };
}

export function medicationStatementResources(p: typeof schema.patients.$inferSelect): FhirResource[] {
  return p.medications.map((m, i) => ({
    resourceType: "MedicationStatement", id: `ms-${p.id.slice(2)}-${i + 1}`, meta: { tag: [SYNTH_TAG] },
    status: "active",
    medicationCodeableConcept: { text: `${m.name} ${m.dose}` },
    subject: { reference: `Patient/${p.id}` },
    dosage: [{ text: m.schedule }],
  }));
}

function letterDocRef(r: typeof schema.referrals.$inferSelect): FhirResource {
  return {
    resourceType: "DocumentReference", id: `docref-${r.id}-letter`, meta: { tag: [SYNTH_TAG] },
    status: "current", type: { text: "Scrisoare medicală" },
    subject: { reference: `Patient/${r.patientId}` },
    date: r.letterReceivedAt ?? r.updatedAt,
    description: `Scrisoare medicală — ${r.specialty}`,
    context: { related: [{ reference: `ServiceRequest/${sr(r.id)}` }] },
    content: [{ attachment: { contentType: "text/plain", title: `Scrisoare medicală ${r.specialty}` } }],
  };
}

/** ID-urile resurselor create de conectorul HL7 → FHIR; la reset le ștergem. */
export function derivedResourceUrls(referralId: string): string[] {
  const urls = [`Encounter/enc-${referralId}`, `DocumentReference/docref-${referralId}-letter`];
  for (let i = 1; i <= 4; i++) {
    urls.push(`Condition/cond-${referralId}-${i}`, `MedicationStatement/ms-${referralId}-new-${i}`);
  }
  return urls;
}

/** Toate resursele clinice ale demo-ului, ca intrări PUT idempotente. */
export async function buildSeedEntries() {
  const entries: { method: "PUT" | "DELETE"; url: string; resource?: FhirResource }[] = [];
  const put = (resource: FhirResource) =>
    entries.push({ method: "PUT", url: `${resource.resourceType}/${resource.id}`, resource });

  // Ștergem întâi resursele derivate (apar doar după fluxul HL7), apoi rescriem totul.
  const [refs, patients] = await Promise.all([db.select().from(schema.referrals), db.select().from(schema.patients)]);
  for (const r of refs) {
    if (r.status === "scrisoare_primita") continue; // acestea își păstrează DocumentReference
    for (const url of derivedResourceUrls(r.id)) entries.push({ method: "DELETE", url });
  }

  put({
    resourceType: "Practitioner", id: CABINET.doctorId, meta: { tag: [SYNTH_TAG] },
    active: true, name: [{ family: "Dumitrescu", given: ["Mihaela"], prefix: ["Dr."] }],
    qualification: [{ code: { text: "Medic specialist medicină de familie" } }],
  });
  for (const p of patients) {
    put(patientResource(p));
    for (const ms of medicationStatementResources(p)) put(ms);
  }
  for (const r of refs) {
    put(serviceRequestResource(r));
    put(taskResource(r));
    if (r.status === "scrisoare_primita") put(letterDocRef(r));
  }
  return entries;
}
