/**
 * Parser HL7 v2 (ER7) minimal, dar corect pentru mesajele din demo: ADT^A03, MDM^T02, ORU^R01.
 * Separatori citiți din MSH-1/MSH-2. Numerotarea câmpurilor urmează standardul (MSH-1 = separatorul).
 */
export type Segment = {
  index: number; // poziția în mesaj (0-based)
  name: string;
  raw: string;
  /** câmpuri 1-based: fields[n] = valoarea brută a câmpului n */
  fields: string[];
};

export type Hl7Message = {
  segments: Segment[];
  sep: { field: string; comp: string; rep: string; esc: string; sub: string };
  raw: string;
};

export function parseHl7(raw: string): Hl7Message {
  const text = raw.replace(/^﻿/, "").replace(/\r\n|\n/g, "\r").replace(/^\x0b|\x1c\r?$/g, "").trim();
  const lines = text.split("\r").map((l) => l.trim()).filter(Boolean);
  if (!lines.length || !lines[0].startsWith("MSH") || lines[0].length < 8) throw new Hl7Error("Mesajul nu începe cu un segment MSH valid");
  const field = lines[0][3];
  const enc = lines[0].split(field)[1] ?? "^~\\&";
  const sep = { field, comp: enc[0] ?? "^", rep: enc[1] ?? "~", esc: enc[2] ?? "\\", sub: enc[3] ?? "&" };
  const segments: Segment[] = lines.map((line, index) => {
    const parts = line.split(field);
    const name = parts[0];
    if (name === "MSH") {
      // MSH-1 = separatorul, MSH-2 = caractere de codare, MSH-n = parts[n-1]
      const fields = ["", field, ...parts.slice(1)];
      return { index, name, raw: line, fields };
    }
    return { index, name, raw: line, fields: ["", ...parts.slice(1)] };
  });
  return { segments, sep, raw: text.replace(/\r/g, "\n") };
}

export class Hl7Error extends Error {}

export const seg = (m: Hl7Message, name: string, nth = 0) => m.segments.filter((s) => s.name === name)[nth];
export const segs = (m: Hl7Message, name: string) => m.segments.filter((s) => s.name === name);

/** Valoarea câmpului n, componenta c (1-based), prima repetiție; fără escape-uri. */
export function val(m: Hl7Message, s: Segment | undefined, n: number, c = 1): string {
  const f = s?.fields[n] ?? "";
  const rep = f.split(m.sep.rep)[0] ?? "";
  const comp = rep.split(m.sep.comp)[c - 1] ?? "";
  return unescapeHl7(m, comp);
}

export function unescapeHl7(m: Hl7Message, s: string): string {
  const e = m.sep.esc;
  return s.replace(new RegExp(`\\${e}([FSRET])\\${e}`, "g"), (_, c: string) =>
    ({ F: m.sep.field, S: m.sep.comp, R: m.sep.rep, E: m.sep.esc, T: m.sep.sub })[c] ?? "");
}

/** Timestamp HL7 (YYYY[MM[DD[HH[MM[SS]]]]][+/-ZZZZ]) → Date, sau null. */
export function parseTs(v: string): Date | null {
  const m = /^(\d{4})(\d{2})?(\d{2})?(\d{2})?(\d{2})?(\d{2})?(?:\.\d+)?([+-]\d{4})?$/.exec(v.trim());
  if (!m) return null;
  const [, y, mo = "01", d = "01", h = "00", mi = "00", s = "00", tz = "+0000"] = m;
  const iso = `${y}-${mo}-${d}T${h}:${mi}:${s}${tz.slice(0, 3)}:${tz.slice(3)}`;
  const date = new Date(iso);
  return Number.isNaN(+date) ? null : date;
}

export function formatTs(d: Date): string {
  const p = (n: number, l = 2) => String(n).padStart(l, "0");
  return `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}+0000`;
}

export const SUPPORTED_TYPES = ["ADT^A03", "MDM^T02", "ORU^R01"] as const;
export type MessageType = (typeof SUPPORTED_TYPES)[number];

export type Diagnosis = { code: string; text: string; system: string; segIndex: number; date: Date | null };
export type MedLine = { action: "START" | "STOP" | "MODIFY"; name: string; dose: string; schedule: string; previous?: string; segIndex: number };

export type Parsed = {
  type: string;
  controlId: string;
  version: string;
  sendingApp: string;
  sendingFacility: string;
  sentAt: Date | null;
  patient: { cnp: string; lastName: string; firstName: string; birthDate: string; sex: string; segIndex: number };
  visit: { number: string; service: string; attending: string; admit: Date | null; discharge: Date | null; segIndex: number } | null;
  referralRef: string | null; // ZBT-2 (ID ServiceRequest), dacă există
  diagnoses: Diagnosis[];
  letter: { docId: string; docType: string; author: string; segIndex: number; lines: { code: string; text: string; segIndex: number }[]; meds: MedLine[]; narrative: string } | null;
};

/** Extrage structura logică dintr-un mesaj parsat (fără a valida). */
export function extract(m: Hl7Message): Parsed {
  const msh = seg(m, "MSH"), pid = seg(m, "PID"), pv1 = seg(m, "PV1"), zbt = seg(m, "ZBT"), txa = seg(m, "TXA");
  const t = val(m, msh, 9, 1), ev = val(m, msh, 9, 2);
  const author = (s?: Segment, n = 7) => [val(m, s, n, 5), val(m, s, n, 3), val(m, s, n, 2)].filter(Boolean).join(" ");
  const diagnoses: Diagnosis[] = segs(m, "DG1").map((d) => ({
    code: val(m, d, 3, 1), text: val(m, d, 3, 2), system: val(m, d, 3, 3), segIndex: d.index, date: parseTs(val(m, d, 5)),
  }));
  const obx = segs(m, "OBX");
  const lines = obx.map((o) => ({ code: val(m, o, 3, 1), text: o.fields[5] ?? "", segIndex: o.index }));
  const meds: MedLine[] = obx.filter((o) => val(m, o, 3, 1) === "MED").map((o) => {
    const f = (o.fields[5] ?? "").split(m.sep.comp);
    return { action: (f[0] as MedLine["action"]), name: unescapeHl7(m, f[1] ?? ""), dose: unescapeHl7(m, f[2] ?? ""), schedule: unescapeHl7(m, f[3] ?? ""), previous: f[4] ? unescapeHl7(m, f[4]) : undefined, segIndex: o.index };
  });
  const narrative = obx.filter((o) => ["11488-4", "DX", "REC"].includes(val(m, o, 3, 1))).map((o) => unescapeHl7(m, o.fields[5] ?? "")).join("\n");
  return {
    type: `${t}^${ev}`,
    controlId: val(m, msh, 10),
    version: val(m, msh, 12),
    sendingApp: val(m, msh, 3),
    sendingFacility: val(m, msh, 4),
    sentAt: parseTs(val(m, msh, 7)),
    patient: {
      cnp: val(m, pid, 3, 1), lastName: val(m, pid, 5, 1), firstName: val(m, pid, 5, 2),
      birthDate: val(m, pid, 7), sex: val(m, pid, 8), segIndex: pid?.index ?? -1,
    },
    visit: pv1 ? {
      number: val(m, pv1, 19), service: val(m, pv1, 10), attending: author(pv1, 7),
      admit: parseTs(val(m, pv1, 44)), discharge: parseTs(val(m, pv1, 45)), segIndex: pv1.index,
    } : null,
    referralRef: zbt ? val(m, zbt, 2) || null : null,
    diagnoses,
    letter: txa || obx.length ? {
      docId: val(m, txa, 12), docType: val(m, txa, 2, 2) || val(m, txa, 2, 1), author: author(txa, 9),
      segIndex: txa?.index ?? obx[0]?.index ?? -1, lines, meds, narrative,
    } : null,
  };
}

export type Issue = { code: string; message: string; segment?: string };

/** Validare structurală + de conținut (fără acces la baza de date). */
export function validate(m: Hl7Message, p: Parsed): Issue[] {
  const issues: Issue[] = [];
  const err = (code: string, message: string, segment?: string) => issues.push({ code, message, segment });
  if (!(SUPPORTED_TYPES as readonly string[]).includes(p.type)) err("MSH-9", `Tip de mesaj neacceptat: „${p.type}”. Acceptate: ${SUPPORTED_TYPES.join(", ")}`, "MSH");
  if (!p.controlId) err("MSH-10", "Lipsește identificatorul mesajului (MSH-10)", "MSH");
  if (!/^2\.\d/.test(p.version)) err("MSH-12", `Versiune HL7 neacceptată: „${p.version || "—"}” (se acceptă 2.x)`, "MSH");
  if (!seg(m, "PID")) err("PID", "Lipsește segmentul PID (pacient)", "PID");
  else {
    if (!p.patient.cnp) err("PID-3", "Lipsește identificatorul pacientului (PID-3)", "PID");
    if (!p.patient.lastName || !p.patient.firstName) err("PID-5", "Lipsește numele pacientului (PID-5)", "PID");
    if (!parseTs(p.patient.birthDate)) err("PID-7", "Data nașterii (PID-7) lipsește sau este invalidă", "PID");
  }
  if (p.type === "ADT^A03") {
    if (!p.visit) err("PV1", "Mesajul de externare nu conține segmentul PV1", "PV1");
    else if (!p.visit.discharge) err("PV1-45", "Lipsește data externării (PV1-45)", "PV1");
    if (!p.diagnoses.length) err("DG1", "Mesajul de externare nu conține niciun diagnostic (DG1)", "DG1");
  }
  if (p.type === "MDM^T02") {
    if (!seg(m, "TXA")) err("TXA", "Lipsește segmentul TXA (document)", "TXA");
    if (!segs(m, "OBX").length) err("OBX", "Scrisoarea nu conține conținut (OBX)", "OBX");
  }
  if (p.type === "ORU^R01") {
    if (!seg(m, "OBR")) err("OBR", "Lipsește segmentul OBR", "OBR");
    if (!segs(m, "OBX").length) err("OBX", "Rezultatul nu conține conținut (OBX)", "OBX");
  }
  for (const med of p.letter?.meds ?? []) {
    if (!["START", "STOP", "MODIFY"].includes(med.action)) err("OBX-5", `Acțiune de medicație necunoscută: „${med.action}”`, "OBX");
    if (!med.name) err("OBX-5", "Linie de medicație fără denumire", "OBX");
  }
  return issues;
}

/** Mesaj ACK HL7 (AA = acceptat, AE = eroare de aplicație). */
export function buildAck(p: Pick<Parsed, "controlId" | "sendingApp" | "sendingFacility">, ok: boolean, text: string, now = new Date()): string {
  const id = `ACK${Date.now().toString(36).toUpperCase()}`;
  return [
    `MSH|^~\\&|CINC|CABINET|${p.sendingApp || "?"}|${p.sendingFacility || "?"}|${formatTs(now)}||ACK|${id}|P|2.5`,
    `MSA|${ok ? "AA" : "AE"}|${p.controlId || "?"}|${text.replace(/[|\r\n]/g, " ").slice(0, 200)}`,
  ].join("\r") + "\r";
}
