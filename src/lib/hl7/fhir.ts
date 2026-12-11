import { SYNTH_TAG, fhirIds } from "../fhir/seed-bundle";
import type { FhirResource } from "../fhir/client";
import type { Parsed } from "./parser";

export const PENDING_TAG = { system: "urn:cinc:etichete", code: "NEVALIDAT", display: "În așteptarea validării medicului" };

/** Legătura dintre o resursă FHIR și locul din mesajul HL7 din care provine (pentru evidențiere). */
export type Link = {
  resource: string; // ex. "Encounter/enc-r-001"
  type: string;
  label: string;
  sources: { segIndex: number; segName: string; fields: number[] }[];
};

export type MappingContext = { referralId: string; patientId: string; startedAt?: string };

const ref = (c: MappingContext) => ({
  patient: { reference: `Patient/${c.patientId}` },
  sr: { reference: `ServiceRequest/${fhirIds.sr(c.referralId)}` },
  enc: { reference: `Encounter/enc-${c.referralId}` },
});

/** ADT^A03 → Encounter + Condition(s). */
export function mapDischarge(p: Parsed, c: MappingContext): { resources: FhirResource[]; links: Link[] } {
  const r = ref(c);
  const resources: FhirResource[] = [];
  const links: Link[] = [];
  const v = p.visit;
  resources.push({
    resourceType: "Encounter", id: `enc-${c.referralId}`, meta: { tag: [SYNTH_TAG, PENDING_TAG] },
    status: "finished",
    class: { system: "http://terminology.hl7.org/CodeSystem/v3-ActCode", code: "AMB", display: "ambulatory" },
    serviceType: { text: v?.service ?? "" },
    subject: r.patient,
    basedOn: [r.sr],
    participant: v?.attending ? [{ individual: { display: v.attending } }] : undefined,
    period: { ...(v?.admit ? { start: v.admit.toISOString() } : {}), ...(v?.discharge ? { end: v.discharge.toISOString() } : {}) },
    identifier: v?.number ? [{ system: "urn:cinc:vizita", value: v.number }] : undefined,
    hospitalization: { dischargeDisposition: { text: "Externat (ADT^A03)" } },
  });
  links.push({
    resource: `Encounter/enc-${c.referralId}`, type: "Encounter", label: "Consult efectuat",
    sources: [
      ...(v ? [{ segIndex: v.segIndex, segName: "PV1", fields: [3, 7, 10, 19, 44, 45] }] : []),
      { segIndex: p.patient.segIndex, segName: "PID", fields: [3] },
    ],
  });
  p.diagnoses.forEach((d, i) => {
    const id = `cond-${c.referralId}-${i + 1}`;
    resources.push({
      resourceType: "Condition", id, meta: { tag: [SYNTH_TAG, PENDING_TAG] },
      clinicalStatus: { coding: [{ system: "http://terminology.hl7.org/CodeSystem/condition-clinical", code: "active" }] },
      verificationStatus: { coding: [{ system: "http://terminology.hl7.org/CodeSystem/condition-ver-status", code: "unconfirmed" }] },
      code: { coding: [{ system: "http://hl7.org/fhir/sid/icd-10", code: d.code, display: d.text }], text: d.text },
      subject: r.patient, encounter: r.enc,
      ...(d.date ? { recordedDate: d.date.toISOString().slice(0, 10) } : {}),
    });
    links.push({ resource: `Condition/${id}`, type: "Condition", label: d.text, sources: [{ segIndex: d.segIndex, segName: "DG1", fields: [3, 5] }] });
  });
  return { resources, links };
}

/** MDM^T02 / ORU^R01 → DocumentReference + MedicationStatement-uri. */
export function mapLetter(p: Parsed, c: MappingContext): { resources: FhirResource[]; links: Link[] } {
  const r = ref(c);
  const L = p.letter!;
  const resources: FhirResource[] = [];
  const links: Link[] = [];
  const body = [
    `Scrisoare medicală — ${p.visit?.service ?? ""}`,
    ...L.lines.filter((l) => ["11488-4", "DX", "REC"].includes(l.code)).map((l) => l.text),
    "Medicație:",
    ...L.meds.map((m) => `${m.action} ${m.name} ${m.dose} — ${m.schedule}`),
  ].join("\n");
  resources.push({
    resourceType: "DocumentReference", id: `docref-${c.referralId}-letter`, meta: { tag: [SYNTH_TAG, PENDING_TAG] },
    status: "current", docStatus: "preliminary",
    type: { coding: [{ system: "http://loinc.org", code: "11488-4", display: "Consult note" }], text: "Scrisoare medicală" },
    subject: r.patient,
    date: (p.sentAt ?? new Date()).toISOString(),
    author: L.author ? [{ display: L.author }] : undefined,
    identifier: L.docId ? [{ system: "urn:cinc:document", value: L.docId }] : undefined,
    description: `Scrisoare medicală — ${p.visit?.service ?? ""}`,
    context: { encounter: [r.enc], related: [r.sr] },
    content: [{ attachment: { contentType: "text/plain", language: "ro", title: "Scrisoare medicală", data: Buffer.from(body, "utf8").toString("base64") } }],
  });
  links.push({
    resource: `DocumentReference/docref-${c.referralId}-letter`, type: "DocumentReference", label: "Scrisoare medicală",
    sources: [
      { segIndex: L.segIndex, segName: "TXA", fields: [2, 9, 12] },
      ...L.lines.filter((l) => l.code !== "MED").map((l) => ({ segIndex: l.segIndex, segName: "OBX", fields: [5] })),
    ],
  });
  L.meds.forEach((m, i) => {
    const id = `ms-${c.referralId}-new-${i + 1}`;
    resources.push({
      resourceType: "MedicationStatement", id, meta: { tag: [SYNTH_TAG, PENDING_TAG] },
      status: m.action === "STOP" ? "stopped" : "active",
      medicationCodeableConcept: { text: `${m.name} ${m.dose}`.trim() },
      subject: r.patient, context: r.enc,
      dosage: [{ text: m.schedule }],
      note: [{ text: m.action === "START" ? "Început la externare" : m.action === "STOP" ? "Oprit la externare" : `Modificat la externare${m.previous ? ` (anterior ${m.previous})` : ""}` }],
    });
    links.push({
      resource: `MedicationStatement/${id}`, type: "MedicationStatement",
      label: `${m.action === "START" ? "Început" : m.action === "STOP" ? "Oprit" : "Modificat"}: ${m.name}`,
      sources: [{ segIndex: m.segIndex, segName: "OBX", fields: [5] }],
    });
  });
  return { resources, links };
}
