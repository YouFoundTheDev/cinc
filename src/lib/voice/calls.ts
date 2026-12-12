import { and, eq, inArray, sql } from "drizzle-orm";
import { db, schema } from "../db";
import { publish } from "../events/bus";
import { addEvent } from "../referrals/service";
import { nowDemo } from "../time";
import { background, sleep } from "./background";
import { buildDynamicVariables, getCallContext, realContactAllowed } from "./context";
import { elevenLabsConfigured, fetchConversation, phoneConfigured, placeOutboundCall, type RemoteConversation } from "./elevenlabs";
import { audit } from "../audit";
import { sendPatientSms } from "./sms";
import { startSimulation, stopSimulation, type Scenario } from "./simulated";

export type CallMode = "telefon" | "browser" | "simulat";
type Call = typeof schema.calls.$inferSelect;
type Line = { role: "agent" | "pacient"; text: string; at?: string };

const OPEN = ["initiat", "in_curs"] as const;
const isOpen = (s: string) => s === "initiat" || s === "in_curs";

/** Modul cerut (panoul demo) e în baza de date: comun tuturor instanțelor. */
export async function getCallMode(): Promise<CallMode> {
  const [row] = await db.select().from(schema.appState).where(eq(schema.appState.key, "call_mode"));
  const v = row?.value;
  return v === "browser" || v === "simulat" || v === "telefon" ? v : "telefon";
}
export async function setCallMode(m: CallMode): Promise<void> {
  await db.insert(schema.appState).values({ key: "call_mode", value: m })
    .onConflictDoUpdate({ target: schema.appState.key, set: { value: m } });
}

/** Modul efectiv: fără chei ElevenLabs/Twilio trecem pe simulare (mock), ca demo-ul să nu se blocheze. */
export function effectiveMode(requested: CallMode): { mode: CallMode; reason?: string } {
  if (requested === "simulat") return { mode: "simulat" };
  if (requested === "browser") return elevenLabsConfigured() ? { mode: "browser" } : { mode: "simulat", reason: "Lipsesc cheile ElevenLabs — apel simulat" };
  return phoneConfigured() ? { mode: "telefon" } : { mode: "simulat", reason: "Lipsesc cheile ElevenLabs/Twilio — apel simulat" };
}

export async function getCall(id: string): Promise<Call | null> {
  const [c] = await db.select().from(schema.calls).where(eq(schema.calls.id, id));
  return c ?? null;
}

async function notify(call: Call, extra: Record<string, unknown> = {}) {
  await publish({ kind: "call.updated", referralId: call.referralId, patientId: call.patientId, data: { callId: call.id, status: call.status, mode: call.mode, ...extra } });
}

/** Actualizează un apel; dacă apelul a dispărut între timp (ex. reset demo), nu face nimic. */
export async function updateCall(id: string, patch: Partial<typeof schema.calls.$inferInsert>): Promise<Call | null> {
  const [c] = await db.update(schema.calls).set(patch).where(eq(schema.calls.id, id)).returning();
  if (!c) return null;
  await notify(c);
  return c;
}

export async function startCall(referralId: string, opts: { mode?: CallMode; scenario?: Scenario } = {}) {
  const ctx = await getCallContext(referralId);
  if (!ctx) throw new Error("Trimitere inexistentă");
  const [open] = await db.select().from(schema.calls).where(and(eq(schema.calls.referralId, referralId), inArray(schema.calls.status, [...OPEN])));
  if (open) return { call: open, note: "Există deja un apel în curs pentru această trimitere.", done: Promise.resolve() };

  let { mode, reason } = effectiveMode(opts.mode ?? (await getCallMode()));
  if (mode === "telefon" && !realContactAllowed(ctx.patient.phone)) {
    mode = "simulat";
    reason = "Număr sintetic (nu este în lista permisă): apel simulat, nu sunăm persoane reale";
  }
  const id = `c-${Date.now().toString(36)}`;
  await db.insert(schema.calls).values({
    id, referralId, patientId: ctx.patient.id, mode, status: "initiat", startedAt: (await nowDemo()).toISOString(),
  });
  await addEvent({
    referralId, patientId: ctx.patient.id, type: "apel_initiat", actor: "Agent AI",
    title: `Apel ${mode === "telefon" ? "telefonic" : mode === "browser" ? "în browser" : "simulat"} inițiat`,
    detail: reason ?? `Către ${ctx.patient.phone}`, payload: { callId: id, mode },
  });
  let call = (await getCall(id))!;
  await notify(call);

  // `done` = continuarea din fundal (simulare / interogare ElevenLabs); pe Vercel e ținută vie cu waitUntil, testele o pot aștepta.
  let done: Promise<void> = Promise.resolve();
  try {
    if (mode === "simulat") done = background(startSimulation(id, opts.scenario ?? "reprogramare"));
    if (mode === "telefon") {
      const out = await placeOutboundCall(ctx.patient.phone, buildDynamicVariables(ctx));
      call = (await updateCall(id, { conversationId: out.conversationId })) ?? call;
      done = background(pollConversation(id));
    }
  } catch (e) {
    call = (await updateCall(id, { status: "esuat", endedAt: (await nowDemo()).toISOString(), outcome: (e as Error).message.slice(0, 300) })) ?? call;
    await addEvent({ referralId, patientId: ctx.patient.id, type: "apel_incheiat", actor: "Sistem", title: "Apelul nu a putut fi inițiat", detail: (e as Error).message.slice(0, 300), payload: { callId: id } });
    await sendPatientSms(referralId, "Apelul nu a putut fi inițiat");
  }
  return { call, note: reason, done };
}

/** Adaugă replici atomic în baza de date (două instanțe pot scrie simultan: fără citire-modificare-scriere). */
export async function appendTranscript(id: string, lines: Line[]): Promise<void> {
  if (!lines.length) return;
  const [c] = await db.update(schema.calls)
    .set({ transcript: sql`coalesce(${schema.calls.transcript}, '[]'::jsonb) || ${JSON.stringify(lines)}::jsonb` })
    .where(eq(schema.calls.id, id)).returning();
  if (c) await notify(c);
}

/** Încheie apelul (idempotent și sigur între instanțe): rezumat în fișă, eveniment în timeline, SMS dacă pacientul nu a răspuns. */
export async function finishCall(id: string, r: { summary?: string; outcome?: string; transcript?: Line[]; noAnswer?: boolean }) {
  const c = await getCall(id);
  if (!c) return;
  if (!isOpen(c.status)) {
    if (r.transcript?.length && (c.transcript?.length ?? 0) < r.transcript.length) await updateCall(id, { transcript: r.transcript });
    if (r.summary && !c.summary) await updateCall(id, { summary: r.summary });
    return;
  }
  stopSimulation(id);
  const transcript = r.transcript?.length ? r.transcript : c.transcript ?? [];
  const noAnswer = r.noAnswer ?? !transcript.some((l) => l.role === "pacient");
  // „revendicare” atomică: dacă webhook-ul și interogarea încheie simultan, doar unul trece de acest UPDATE
  const [done] = await db.update(schema.calls).set({
    status: noAnswer ? "fara_raspuns" : "incheiat", endedAt: (await nowDemo()).toISOString(),
    transcript, summary: r.summary ?? c.summary, outcome: r.outcome ?? c.outcome,
  }).where(and(eq(schema.calls.id, id), inArray(schema.calls.status, [...OPEN]))).returning();
  if (!done) return;
  await notify(done);
  await addEvent({
    referralId: c.referralId, patientId: c.patientId, type: "apel_incheiat", actor: "Agent AI",
    title: noAnswer ? "Pacientul nu a răspuns" : "Apel încheiat — rezumat în fișă",
    detail: done.summary ?? (noAnswer ? "Nicio convorbire stabilită" : null), payload: { callId: id, transcriptLines: transcript.length },
  });
  await audit({ actor: "Agent AI", role: "agent", action: "apel.incheiat", subject: c.patientId, purpose: noAnswer ? "Apel fără răspuns" : "Rezumat și transcript salvate în fișă", data: `Transcript (${transcript.length} replici), rezumat apel` });
  if (noAnswer) await sendPatientSms(c.referralId, "Pacientul nu a răspuns la apel");
}

/** O singură interogare ElevenLabs pentru un apel telefonic: transcript „aproape live” + final. Întoarce true dacă apelul s-a încheiat. */
export async function refreshFromRemote(callId: string): Promise<boolean> {
  const c = await getCall(callId);
  if (!c || !isOpen(c.status)) return true;
  if (!c.conversationId) return false;
  const rc: RemoteConversation = await fetchConversation(c.conversationId);
  if (rc.status === "in-progress" && c.status === "initiat") await updateCall(callId, { status: "in_curs" });
  if (rc.transcript.length && rc.transcript.length !== (c.transcript?.length ?? 0)) await updateCall(callId, { transcript: rc.transcript });
  if (rc.status === "done") { await finishCall(callId, { summary: rc.summary, transcript: rc.transcript, outcome: rc.success }); return true; }
  if (rc.status === "failed") { await finishCall(callId, { transcript: rc.transcript, noAnswer: true, outcome: "failed" }); return true; }
  return false;
}

const pollers = ((globalThis as unknown as { __cincPollers?: Set<string> }).__cincPollers ??= new Set<string>());

/**
 * Interoghează ElevenLabs în fundal (rulat prin `background`/waitUntil). Limitat la ~280 s (maxDuration Vercel);
 * după aceea încheierea vine prin webhook sau prin reîmprospătarea din /api/calls/[id] (vezi refreshFromRemote).
 */
export async function pollConversation(callId: string): Promise<void> {
  if (pollers.has(callId)) return; // doar deduplicare locală; corectitudinea vine din starea din baza de date
  pollers.add(callId);
  const started = Date.now();
  try {
    while (Date.now() - started < 280_000) {
      await sleep(2500);
      try { if (await refreshFromRemote(callId)) return; } catch { /* reîncercăm */ }
    }
  } finally { pollers.delete(callId); }
}
