/**
 * Evenimente live prin baza de date (nu prin memoria unei instanțe): `publish` scrie în `live_events`,
 * fluxul SSE (`/api/stream`) al ORICĂREI instanțe le citește. Necesar pe Vercel, unde cererile ajung pe instanțe diferite.
 */
import { db, ready, schema } from "../db";

export type LiveEvent = {
  kind: string; // referral.changed | event.added | call.updated | hl7.received | clock.changed | demo.reset | …
  referralId?: string;
  patientId?: string;
  data?: Record<string, unknown>;
  at: string;
};

/** Trebuie `await`-at: pe serverless, o scriere neașteptată poate fi pierdută la înghețarea funcției. Nu aruncă. */
export async function publish(e: Omit<LiveEvent, "at">): Promise<void> {
  try {
    await ready;
    await db.insert(schema.liveEvents).values({
      at: new Date().toISOString(), kind: e.kind, referralId: e.referralId ?? null, patientId: e.patientId ?? null, data: e.data ?? null,
    });
  } catch (err) {
    console.warn("[live] publish eșuat:", (err as Error).message);
  }
}
