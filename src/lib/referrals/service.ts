import { eq } from "drizzle-orm";
import { db, schema } from "../db";
import { publish } from "../events/bus";
import { fhirPut } from "../fhir/client";
import { serviceRequestResource, taskResource } from "../fhir/seed-bundle";
import { nowDemo } from "../time";

type Referral = typeof schema.referrals.$inferSelect;
export type Status = Referral["status"];

export type AddEventInput = {
  referralId: string | null;
  patientId: string;
  type: string;
  actor: string;
  title: string;
  detail?: string | null;
  payload?: Record<string, unknown>;
  at?: Date;
};

export function addEvent(input: AddEventInput) {
  const at = (input.at ?? nowDemo()).toISOString();
  const row = db.insert(schema.events).values({
    referralId: input.referralId, patientId: input.patientId, type: input.type, at,
    actor: input.actor, title: input.title, detail: input.detail ?? null, payload: input.payload ?? null,
  }).returning().get();
  publish({ kind: "event.added", referralId: input.referralId ?? undefined, patientId: input.patientId, data: { type: input.type, title: input.title } });
  return row;
}

/** Sincronizare best-effort a Task + ServiceRequest în HAPI; nu blochează UI-ul dacă FHIR e oprit. */
export function syncReferralToFhir(referralId: string) {
  if (process.env.CINC_DISABLE_FHIR) return;
  const r = db.select().from(schema.referrals).where(eq(schema.referrals.id, referralId)).get();
  if (!r) return;
  Promise.all([fhirPut(serviceRequestResource(r)), fhirPut(taskResource(r))]).catch((e) =>
    console.warn(`[fhir] sincronizare ${referralId} eșuată:`, (e as Error).message),
  );
}

export type StatusChange = {
  to: Status;
  actor: string;
  eventType?: string;
  title: string;
  detail?: string;
  patch?: Partial<Pick<Referral, "scheduledAt" | "scheduledPlace" | "performedAt" | "letterReceivedAt" | "blockedReason" | "barrier" | "barrierNote" | "escalated">>;
  at?: Date;
};

/** Mută o trimitere în altă stare: DB + eveniment în timeline + SSE + sincronizare FHIR. */
export function changeReferralStatus(referralId: string, c: StatusChange) {
  const before = db.select().from(schema.referrals).where(eq(schema.referrals.id, referralId)).get();
  if (!before) throw new Error(`Trimitere inexistentă: ${referralId}`);
  const at = (c.at ?? nowDemo()).toISOString();
  db.update(schema.referrals).set({ status: c.to, updatedAt: at, ...(c.patch ?? {}) }).where(eq(schema.referrals.id, referralId)).run();
  addEvent({
    referralId, patientId: before.patientId, type: c.eventType ?? c.to, actor: c.actor,
    title: c.title, detail: c.detail, at: c.at, payload: { from: before.status, to: c.to },
  });
  publish({ kind: "referral.changed", referralId, patientId: before.patientId, data: { from: before.status, to: c.to } });
  syncReferralToFhir(referralId);
  return db.select().from(schema.referrals).where(eq(schema.referrals.id, referralId)).get()!;
}
