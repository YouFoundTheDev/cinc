import { desc } from "drizzle-orm";
import { audit } from "../audit";
import { db, schema } from "../db";
import { publish } from "../events/bus";
import { SPECIALTIES } from "../seed/data";
import { addDays, nowDemo } from "../time";
import { addEvent, syncReferralToFhir } from "./service";

export type NewReferral = { patientId: string; specialty: string; priority: "normala" | "urgenta" | "oncologica"; reason: string };

/** Emite o trimitere nouă (DB + eveniment + FHIR + SSE + audit). Valabilitate 30 de zile. */
export function createReferral(input: NewReferral, who: { name: string; role: string }) {
  const patient = db.select().from(schema.patients).all().find((p) => p.id === input.patientId);
  if (!patient) throw new Error("Pacient inexistent");
  if (!(SPECIALTIES as readonly string[]).includes(input.specialty)) throw new Error("Specialitate necunoscută");
  const last = db.select({ id: schema.referrals.id }).from(schema.referrals).orderBy(desc(schema.referrals.id)).limit(1).get();
  const n = last ? Number(last.id.slice(2)) + 1 : 1;
  const id = `r-${String(n).padStart(3, "0")}`;
  const now = nowDemo();
  db.insert(schema.referrals).values({
    id, patientId: patient.id, specialty: input.specialty, priority: input.priority, reason: input.reason.trim(),
    issuedAt: now.toISOString(), expiresAt: addDays(now, 30).toISOString(), status: "emisa", escalated: false, updatedAt: now.toISOString(),
  }).run();
  addEvent({
    referralId: id, patientId: patient.id, type: "emisa", actor: who.name,
    title: `Bilet de trimitere emis — ${input.specialty}`,
    detail: `${input.priority === "normala" ? "Prioritate normală" : input.priority === "urgenta" ? "URGENTĂ" : "ONCOLOGICĂ"} · ${input.reason.trim()}`,
  });
  syncReferralToFhir(id);
  audit({ actor: who.name, role: who.role, action: "trimitere.emisa", subject: patient.id, purpose: "Emitere bilet de trimitere", data: `Trimitere ${id} · ${input.specialty} · ${input.priority}` });
  publish({ kind: "referral.changed", referralId: id, patientId: patient.id, data: { from: null, to: "emisa", created: true } });
  return { id, patientId: patient.id };
}
