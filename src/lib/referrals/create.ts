import { desc, eq } from "drizzle-orm";
import { audit } from "../audit";
import { db, schema } from "../db";
import { publish } from "../events/bus";
import { SPECIALTIES } from "../seed/data";
import { addDays, nowDemo } from "../time";
import { addEvent, syncReferralToFhir } from "./service";

export type NewReferral = { patientId: string; specialty: string; priority: "normala" | "urgenta" | "oncologica"; reason: string };

/** Emite o trimitere nouă (DB + eveniment + FHIR + SSE + audit). Valabilitate 30 de zile. */
export async function createReferral(input: NewReferral, who: { name: string; role: string }) {
  const [patient] = await db.select().from(schema.patients).where(eq(schema.patients.id, input.patientId));
  if (!patient) throw new Error("Pacient inexistent");
  if (!(SPECIALTIES as readonly string[]).includes(input.specialty)) throw new Error("Specialitate necunoscută");
  const [last] = await db.select({ id: schema.referrals.id }).from(schema.referrals).orderBy(desc(schema.referrals.id)).limit(1);
  const n = last ? Number(last.id.slice(2)) + 1 : 1;
  const id = `r-${String(n).padStart(3, "0")}`;
  const now = await nowDemo();
  await db.insert(schema.referrals).values({
    id, patientId: patient.id, specialty: input.specialty, priority: input.priority, reason: input.reason.trim(),
    issuedAt: now.toISOString(), expiresAt: addDays(now, 30).toISOString(), status: "emisa", escalated: false, updatedAt: now.toISOString(),
  });
  await addEvent({
    referralId: id, patientId: patient.id, type: "emisa", actor: who.name,
    title: `Bilet de trimitere emis — ${input.specialty}`,
    detail: `${input.priority === "normala" ? "Prioritate normală" : input.priority === "urgenta" ? "URGENTĂ" : "ONCOLOGICĂ"} · ${input.reason.trim()}`,
  });
  await syncReferralToFhir(id);
  await audit({ actor: who.name, role: who.role, action: "trimitere.emisa", subject: patient.id, purpose: "Emitere bilet de trimitere", data: `Trimitere ${id} · ${input.specialty} · ${input.priority}` });
  await publish({ kind: "referral.changed", referralId: id, patientId: patient.id, data: { from: null, to: "emisa", created: true } });
  return { id, patientId: patient.id };
}
