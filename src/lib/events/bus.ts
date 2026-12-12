/** Bus de evenimente în memorie → SSE. Singleton pe globalThis (rutele Next pot avea instanțe separate de modul). */
export type LiveEvent = {
  kind: string; // referral.changed | event.added | call.updated | hl7.received | clock.changed | demo.reset | …
  referralId?: string;
  patientId?: string;
  data?: Record<string, unknown>;
  at: string;
};

type Listener = (e: LiveEvent) => void;
const g = globalThis as unknown as { __cincBus?: Set<Listener> };
const listeners = (g.__cincBus ??= new Set<Listener>());

import { markDirty } from "../db/persist";

export function publish(e: Omit<LiveEvent, "at">) {
  markDirty();
  const full: LiveEvent = { ...e, at: new Date().toISOString() };
  for (const l of [...listeners]) {
    try { l(full); } catch { /* un client căzut nu oprește ceilalți */ }
  }
}

export function subscribe(l: Listener): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}
