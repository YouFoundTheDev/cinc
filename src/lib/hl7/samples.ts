import { eq } from "drizzle-orm";
import { db, schema } from "../db";
import { addDays, nowDemo } from "../time";
import { formatTs } from "./parser";

/** Construiește un segment din {numărCâmp: valoare}. */
function line(name: string, fields: Record<number, string>, isMsh = false): string {
  const max = Math.max(...Object.keys(fields).map(Number));
  const arr: string[] = [];
  for (let i = isMsh ? 2 : 1; i <= max; i++) arr.push(fields[i] ?? "");
  return `${name}|${arr.join("|")}`;
}

const SERVICE_CODE: Record<string, string> = {
  Gastroenterologie: "GASTRO", Cardiologie: "CARDIO", Oncologie: "ONCO", Endocrinologie: "ENDO", Neurologie: "NEURO",
  ORL: "ORL", Oftalmologie: "OFTAL", Ortopedie: "ORTO", Dermatologie: "DERM", Urologie: "URO", Pneumologie: "PNEUMO",
  Reumatologie: "REUMA", Ginecologie: "GINE", Nefrologie: "NEFRO",
};
export const serviceToSpecialty = (code: string) => Object.entries(SERVICE_CODE).find(([, c]) => c === code)?.[0] ?? null;

/**
 * Mesajele HL7 v2 pentru scenariul demo (dna Ionescu, FIT pozitiv → colonoscopie cu polipectomie).
 * Pentru alte trimiteri generează o externare generică, ca butonul să funcționeze pe orice card.
 */
export async function buildDischargeMessages(referralId: string) {
  const [r] = await db.select().from(schema.referrals).where(eq(schema.referrals.id, referralId));
  if (!r) throw new Error("Trimitere inexistentă");
  const [p] = await db.select().from(schema.patients).where(eq(schema.patients.id, r.patientId));
  const now = await nowDemo();
  const visit = r.scheduledAt ? new Date(r.scheduledAt) : addDays(now, -2);
  const admit = new Date(visit); const discharge = new Date(visit.getTime() + 80 * 60_000);
  const gastro = r.specialty === "Gastroenterologie";
  const svc = SERVICE_CODE[r.specialty] ?? "GEN";
  const doctor = gastro ? "D001^Păun^Radu^^^Dr." : "D002^Specialist^Medic^^^Dr.";
  const sendingApp = "HIS_AMBULATORIU", sendingFacility = r.scheduledPlace?.toUpperCase().replace(/\s+/g, "_") ?? "AMBULATORIU";
  const bt = `sr-${r.id.slice(2)}`;
  const cnp = p.cnp;

  const msh = (type: string, id: string) =>
    `MSH|^~\\&|${sendingApp}|${sendingFacility}|CINC|CABINET_DUMITRESCU|${formatTs(now)}||${type}|${id}|P|2.5|||AL|NE||UTF-8`;
  const common = (evn: string) => [
    line("EVN", { 1: evn, 2: formatTs(now) }),
    line("PID", { 1: "1", 3: `${cnp}^^^CNP-SINTETIC^NI`, 5: `${p.lastName}^${p.firstName}`, 7: p.birthDate.replace(/-/g, ""), 8: p.sex, 11: `Str. Exemplu 1^^${p.city}^^^RO` }),
    line("PV1", { 1: "1", 2: "O", 3: `${svc}^^^AMBULATORIU`, 7: doctor, 10: svc, 19: `V${visit.getUTCFullYear()}-${(Math.abs(hash(r.id)) % 9000) + 1000}`, 44: formatTs(admit), 45: formatTs(discharge) }),
  ];
  const stamp = Date.now().toString(36).toUpperCase();

  const dx = gastro
    ? [["K63.5", "Polip al colonului"]]
    : [["Z09", `Control după tratament — ${r.specialty}`]];

  const adt = [
    msh("ADT^A03^ADT_A03", `ADT${stamp}`),
    ...common("A03"),
    ...dx.map(([c, t], i) => line("DG1", { 1: String(i + 1), 3: `${c}^${t}^I10`, 5: formatTs(visit).slice(0, 8), 6: "F" })),
    line("ZBT", { 1: "1", 2: bt, 3: `BT-${r.issuedAt.slice(0, 4)}-${r.id.slice(2)}` }),
  ].join("\r") + "\r";

  const meds = gastro
    ? [
        ["MED", "START^Pantoprazol^40 mg^1 comprimat dimineața, 14 zile"],
        ["MED", "STOP^Aspirină^75 mg^oprită temporar, 7 zile după polipectomie"],
        ["MED", "MODIFY^Atorvastatină^40 mg^1 comprimat seara^20 mg"],
      ]
    : [["MED", "START^Paracetamol^500 mg^la nevoie, max. 3 pe zi"]];
  const narrative = gastro
    ? [
        ["11488-4", "Pacientă de 64 de ani, trimisă pentru test FIT pozitiv la screeningul colorectal. Colonoscopie completă până la cec, pregătire bună."],
        ["DX", "Polip adenomatos de colon sigmoid (~8 mm), rezecat endoscopic complet prin polipectomie. Histopatologie: adenom tubulo-viloas cu displazie de grad scăzut, fără semne de malignitate."],
        ["REC", "Colonoscopie de control peste 3 ani. Reluarea aspirinei după 7 zile, conform schemei din scrisoare. Revine la medicul de familie pentru ajustarea tratamentului."],
      ]
    : [
        ["11488-4", `Consult de specialitate (${r.specialty}) efectuat. Evoluție favorabilă.`],
        ["DX", `Control ${r.specialty.toLowerCase()} fără modificări semnificative.`],
        ["REC", "Revine la medicul de familie pentru urmărire."],
      ];
  let n = 0;
  const mdm = [
    msh("MDM^T02^MDM_T02", `MDM${stamp}`),
    ...common("T02"),
    line("TXA", { 1: "1", 2: "CN^Scrisoare medicală^HL70270", 3: "TX", 4: formatTs(discharge), 9: doctor, 12: `DOC-${visit.getUTCFullYear()}-${(Math.abs(hash(r.id + "d")) % 90000) + 10000}`, 17: "AU" }),
    ...narrative.map(([c, t]) => line("OBX", { 1: String(++n), 2: "TX", 3: `${c}^${c === "11488-4" ? "Scrisoare medicală" : c === "DX" ? "Diagnostic" : "Recomandări"}^${c === "11488-4" ? "LN" : "L"}`, 4: "1", 5: t, 11: "F" })),
    ...meds.map(([c, t]) => line("OBX", { 1: String(++n), 2: "TX", 3: `${c}^Medicație la externare^L`, 4: "1", 5: t, 11: "F" })),
  ].join("\r") + "\r";

  return { adt, mdm };
}

function hash(s: string) {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0;
  return h;
}
