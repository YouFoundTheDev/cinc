import { eq } from "drizzle-orm";
import { db, schema } from "../db";
import { publish } from "../events/bus";
import { addEvent } from "../referrals/service";
import { nowDemo } from "../time";
import { buildDynamicVariables, getCallContext, realContactAllowed } from "./context";
import { elevenLabsConfigured, fetchConversation, phoneConfigured, placeOutboundCall, type RemoteConversation } from "./elevenlabs";
import { audit } from "../audit";
import { sendPatientSms } from "./sms";
import { startSimulation, stopSimulation, type Scenario } from "./simulated";

export type CallMode = "telefon" | "browser" | "simulat";
type Call = typeof schema.calls.$inferSelect;
type Line = { role: "agent" | "pacient"; text: string; at?: string };

export function getCallMode(): CallMode {
  const v = db.select().from(schema.appState).where(eq(schema.appState.key, "call_mode")).get()?.value;
  return v === "browser" || v === "simulat" || v === "telefon" ? v : "telefon";
}
export function setCallMode(m: CallMode) {
  db.insert(schema.appState).values({ key: "call_mode", value: m })
    .onConflictDoUpdate({ target: schema.appState.key, set: { value: m } }).run();
}

/** Modul efectiv: fără chei ElevenLabs/Twilio trecem pe simulare (mock), ca demo-ul să nu se blocheze. */
export function effectiveMode(requested: CallMode): { mode: CallMode; reason?: string } {
  if (requested === "simulat") return { mode: "simulat" };
  if (requested === "browser") return elevenLabsConfigured() ? { mode: "browser" } : { mode: "simulat", reason: "Lipsesc cheile ElevenLabs — apel simulat" };
  return phoneConfigured() ? { mode: "telefon" } : { mode: "simulat", reason: "Lipsesc cheile ElevenLabs/Twilio — apel simulat" };
}

export function getCall(id: string) {
  return db.select().from(schema.calls).where(eq(schema.calls.id, id)).get() ?? null;
}

function notify(call: Call, extra: Record<string, unknown> = {}) {
  publish({ kind: "call.updated", referralId: call.referralId, patientId: call.patientId, data: { callId: call.id, status: call.status, mode: call.mode, ...extra } });
}

/** Actualizează un apel; dacă apelul a dispărut între timp (ex. reset demo), nu face nimic. */
export function updateCall(id: string, patch: Partial<typeof schema.calls.$inferInsert>): Call | null {
  db.update(schema.calls).set(patch).where(eq(schema.calls.id, id)).run();
  const c = getCall(id);
  if (c) notify(c);
  return c;
}

export async function startCall(referralId: string, opts: { mode?: CallMode; scenario?: Scenario } = {}) {
  const ctx = getCallContext(referralId);
  if (!ctx) throw new Error("Trimitere inexistentă");
  const open = db.select().from(schema.calls).where(eq(schema.calls.referralId, referralId)).all().find((c) => c.status === "initiat" || c.status === "in_curs");
  if (open) return { call: open, note: "Există deja un apel în curs pentru această trimitere." };

  let { mode, reason } = effectiveMode(opts.mode ?? getCallMode());
  if (mode === "telefon" && !realContactAllowed(ctx.patient.phone)) {
    mode = "simulat";
    reason = "Număr sintetic (nu este în lista permisă): apel simulat, nu sunăm persoane reale";
  }
  const id = `c-${Date.now().toString(36)}`;
  db.insert(schema.calls).values({
    id, referralId, patientId: ctx.patient.id, mode, status: "initiat", startedAt: nowDemo().toISOString(),
  }).run();
  addEvent({
    referralId, patientId: ctx.patient.id, type: "apel_initiat", actor: "Agent AI",
    title: `Apel ${mode === "telefon" ? "telefonic" : mode === "browser" ? "în browser" : "simulat"} inițiat`,
    detail: reason ?? `Către ${ctx.patient.phone}`, payload: { callId: id, mode },
  });
  let call = getCall(id)!;
  notify(call);

  try {
    if (mode === "simulat") startSimulation(id, opts.scenario ?? "reprogramare");
    if (mode === "telefon") {
      const out = await placeOutboundCall(ctx.patient.phone, buildDynamicVariables(ctx));
      call = updateCall(id, { conversationId: out.conversationId }) ?? call;
      pollConversation(id);
    }
  } catch (e) {
    call = updateCall(id, { status: "esuat", endedAt: nowDemo().toISOString(), outcome: (e as Error).message.slice(0, 300) }) ?? call;
    addEvent({ referralId, patientId: ctx.patient.id, type: "apel_incheiat", actor: "Sistem", title: "Apelul nu a putut fi inițiat", detail: (e as Error).message.slice(0, 300), payload: { callId: id } });
    await sendPatientSms(referralId, "Apelul nu a putut fi inițiat");
  }
  return { call, note: reason };
}

export function appendTranscript(id: string, lines: Line[]) {
  const c = getCall(id);
  if (!c) return;
  updateCall(id, { transcript: [...(c.transcript ?? []), ...lines] });
}

/** Încheie apelul (idempotent): rezumat în fișă, eveniment în timeline, SMS dacă pacientul nu a răspuns. */
export async function finishCall(id: string, r: { summary?: string; outcome?: string; transcript?: Line[]; noAnswer?: boolean }) {
  const c = getCall(id);
  if (!c) return;
  if (c.status === "incheiat" || c.status === "fara_raspuns") {
    if (r.transcript?.length && (c.transcript?.length ?? 0) < r.transcript.length) updateCall(id, { transcript: r.transcript });
    if (r.summary && !c.summary) updateCall(id, { summary: r.summary });
    return;
  }
  stopSimulation(id);
  const transcript = r.transcript?.length ? r.transcript : c.transcript ?? [];
  const noAnswer = r.noAnswer ?? !transcript.some((l) => l.role === "pacient");
  const done = updateCall(id, {
    status: noAnswer ? "fara_raspuns" : "incheiat", endedAt: nowDemo().toISOString(),
    transcript, summary: r.summary ?? c.summary, outcome: r.outcome ?? c.outcome,
  });
  if (!done) return;
  addEvent({
    referralId: c.referralId, patientId: c.patientId, type: "apel_incheiat", actor: "Agent AI",
    title: noAnswer ? "Pacientul nu a răspuns" : "Apel încheiat — rezumat în fișă",
    detail: done.summary ?? (noAnswer ? "Nicio convorbire stabilită" : null), payload: { callId: id, transcriptLines: transcript.length },
  });
  audit({ actor: "Agent AI", role: "agent", action: "apel.incheiat", subject: c.patientId, purpose: noAnswer ? "Apel fără răspuns" : "Rezumat și transcript salvate în fișă", data: `Transcript (${transcript.length} replici), rezumat apel` });
  if (noAnswer) await sendPatientSms(c.referralId, "Pacientul nu a răspuns la apel");
}

const pollers = ((globalThis as unknown as { __cincPollers?: Map<string, boolean> }).__cincPollers ??= new Map());

/** Interoghează ElevenLabs pentru starea conversației: transcript „aproape live” + final. */
export function pollConversation(callId: string) {
  if (pollers.get(callId)) return;
  pollers.set(callId, true);
  const started = Date.now();
  const tick = async () => {
    const c = getCall(callId);
    if (!c || !pollers.get(callId) || c.status === "incheiat" || c.status === "fara_raspuns" || Date.now() - started > 25 * 60_000) { pollers.delete(callId); return; }
    if (c.conversationId) {
      try {
        const rc: RemoteConversation = await fetchConversation(c.conversationId);
        if (rc.status === "in-progress" && c.status === "initiat") updateCall(callId, { status: "in_curs" });
        if (rc.transcript.length && rc.transcript.length !== (c.transcript?.length ?? 0)) updateCall(callId, { transcript: rc.transcript });
        if (rc.status === "done") { pollers.delete(callId); await finishCall(callId, { summary: rc.summary, transcript: rc.transcript, outcome: rc.success }); return; }
        if (rc.status === "failed") { pollers.delete(callId); await finishCall(callId, { transcript: rc.transcript, noAnswer: true, outcome: "failed" }); return; }
      } catch { /* reîncercăm */ }
    }
    setTimeout(tick, 2500);
  };
  setTimeout(tick, 2500);
}
