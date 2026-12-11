import { eq } from "drizzle-orm";
import { db, schema } from "../db";
import { fmtDate } from "../format";
import { CABINET } from "../seed/data";

export type CallContext = {
  referral: typeof schema.referrals.$inferSelect;
  patient: typeof schema.patients.$inferSelect;
};

export function getCallContext(referralId: string): CallContext | null {
  const referral = db.select().from(schema.referrals).where(eq(schema.referrals.id, referralId)).get();
  if (!referral) return null;
  const patient = db.select().from(schema.patients).where(eq(schema.patients.id, referral.patientId)).get();
  return patient ? { referral, patient } : null;
}

export const adresare = (p: { sex: "F" | "M"; lastName: string }) => `${p.sex === "F" ? "doamna" : "domnul"} ${p.lastName}`;

/** Variabilele dinamice trimise agentului ElevenLabs (folosite în prompt ca {{nume}}). */
export function buildDynamicVariables(ctx: CallContext): Record<string, string> {
  const { referral: r, patient: p } = ctx;
  return {
    referral_id: r.id,
    nume_pacient: `${p.firstName} ${p.lastName}`,
    adresare: adresare(p),
    specialitate: r.specialty.toLowerCase(),
    data_trimiterii: fmtDate(r.issuedAt),
    data_expirarii: fmtDate(r.expiresAt),
    nume_medic: CABINET.doctorName,
  };
}

/**
 * SIGURANȚĂ: apelurile telefonice reale (și SMS-urile) merg DOAR către numere din lista permisă:
 * DEMO_PATIENT_PHONE (+ opțional CALL_ALLOWLIST, separate prin virgulă). Pacienții sintetici au numere
 * fictive care ar putea aparține unor persoane reale — pe ei nu sunăm niciodată.
 */
export function realContactAllowed(phone: string): boolean {
  const list = [process.env.DEMO_PATIENT_PHONE, ...(process.env.CALL_ALLOWLIST ?? "").split(",")].map((x) => x?.replace(/\s/g, "")).filter(Boolean);
  return list.includes(phone.replace(/\s/g, ""));
}
