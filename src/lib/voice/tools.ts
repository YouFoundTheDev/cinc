import { and, asc, eq, gt, inArray, isNull, ne, or } from "drizzle-orm";
import { db, schema } from "../db";
import { audit } from "../audit";
import { publish } from "../events/bus";
import { fmtLong, fmtTime } from "../format";
import { addEvent, changeReferralStatus } from "../referrals/service";
import { diffDays, nowDemo } from "../time";
import { getCallContext } from "./context";

/**
 * Server tools apelate de agentul vocal (ElevenLabs → tunel public → /api/tools/<nume>)
 * sau de simularea locală. Fiecare apel actualizează live dashboard-ul și timeline-ul.
 * Întoarcem texte scurte, în română, pe care agentul le poate rosti.
 */

export type ToolInput = { referral_id?: string; conversation_id?: string; [k: string]: unknown };
export type ToolResult = Record<string, unknown>;

export type Barrier = "listă de așteptare" | "transport" | "cost" | "nu a înțeles" | "alta";

const strip = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
export function normalizeBarrier(raw: unknown): Barrier {
  const v = strip(String(raw ?? ""));
  if (v.includes("asteptare") || v.includes("lista")) return "listă de așteptare";
  if (v.includes("transport")) return "transport";
  if (v.includes("cost") || v.includes("bani") || v.includes("pret")) return "cost";
  if (v.includes("inteles") || v.includes("inteleg")) return "nu a înțeles";
  return "alta";
}

/** Apelul activ căruia îi aparține acest tool: după conversation_id, altfel ultimul apel deschis pentru trimitere. */
export async function findActiveCall(referralId: string, conversationId?: string) {
  if (conversationId) {
    const [c] = await db.select().from(schema.calls).where(eq(schema.calls.conversationId, conversationId));
    if (c) return c;
  }
  const open = await db.select().from(schema.calls)
    .where(and(eq(schema.calls.referralId, referralId), inArray(schema.calls.status, ["initiat", "in_curs"])))
    .orderBy(asc(schema.calls.startedAt));
  return open[open.length - 1] ?? null;
}

async function touchCall(referralId: string, conversationId?: string) {
  const call = await findActiveCall(referralId, conversationId);
  if (call && call.status === "initiat") {
    await db.update(schema.calls).set({ status: "in_curs", conversationId: call.conversationId ?? conversationId ?? null }).where(eq(schema.calls.id, call.id));
  }
  if (call) await publish({ kind: "call.updated", referralId, patientId: call.patientId, data: { callId: call.id, status: call.status === "initiat" ? "in_curs" : call.status } });
  return call;
}

const describeSlot = (s: typeof schema.slots.$inferSelect, now: Date) => {
  const days = Math.max(1, Math.round(diffDays(s.startsAt, now)));
  return `${fmtLong(s.startsAt)}, ora ${fmtTime(s.startsAt)}, la ${s.place}, cu ${s.doctor} (peste ${days} ${days === 1 ? "zi" : "zile"})`;
};

export async function cautaLocuriDisponibile(input: ToolInput): Promise<ToolResult> {
  const ctx = input.referral_id ? await getCallContext(input.referral_id) : null;
  if (!ctx) return { succes: false, mesaj: "Nu am găsit trimiterea." };
  const now = await nowDemo();
  const slots = await db.select().from(schema.slots)
    .where(and(eq(schema.slots.specialty, ctx.referral.specialty), isNull(schema.slots.bookedByReferralId), gt(schema.slots.startsAt, now.toISOString())))
    .orderBy(asc(schema.slots.startsAt)).limit(3);
  await touchCall(ctx.referral.id, input.conversation_id);
  await addEvent({
    referralId: ctx.referral.id, patientId: ctx.patient.id, type: "locuri_cautate", actor: "Agent AI",
    title: `Caută locuri la ${ctx.referral.specialty.toLowerCase()}`,
    detail: slots.length ? `${slots.length} locuri găsite; primul: ${describeSlot(slots[0], now)}` : "Nu există locuri libere în perioada următoare",
    payload: { slotIds: slots.map((s) => s.id) },
  });
  if (!slots.length) return { succes: true, locuri: [], mesaj: "Momentan nu există locuri libere." };
  return {
    succes: true,
    locuri: slots.map((s) => ({ slot_id: s.id, descriere: describeSlot(s, now) })),
    mesaj: "Propune pacientului primul loc; spune data, ora și locul, apoi cere confirmarea.",
  };
}

export async function programeaza(input: ToolInput): Promise<ToolResult> {
  const ctx = input.referral_id ? await getCallContext(input.referral_id) : null;
  if (!ctx) return { succes: false, mesaj: "Nu am găsit trimiterea." };
  const r = ctx.referral;
  if (!["emisa", "programata"].includes(r.status)) return { succes: false, mesaj: "Trimiterea nu mai poate fi programată." };
  const [slot] = await db.select().from(schema.slots).where(eq(schema.slots.id, String(input.slot_id ?? "")));
  if (!slot || slot.specialty !== r.specialty) return { succes: false, mesaj: "Locul ales nu există. Caută din nou locurile disponibile." };
  if (slot.bookedByReferralId && slot.bookedByReferralId !== r.id) return { succes: false, mesaj: "Locul a fost ocupat între timp. Caută din nou." };
  const now = await nowDemo();
  // rezervare atomică (două apeluri simultane nu pot lua același loc), apoi eliberăm o eventuală programare anterioară
  const claimed = await db.update(schema.slots).set({ bookedByReferralId: r.id })
    .where(and(eq(schema.slots.id, slot.id), or(isNull(schema.slots.bookedByReferralId), eq(schema.slots.bookedByReferralId, r.id)))).returning({ id: schema.slots.id });
  if (!claimed.length) return { succes: false, mesaj: "Locul a fost ocupat între timp. Caută din nou." };
  await db.update(schema.slots).set({ bookedByReferralId: null }).where(and(eq(schema.slots.bookedByReferralId, r.id), ne(schema.slots.id, slot.id)));
  await touchCall(r.id, input.conversation_id);
  await changeReferralStatus(r.id, {
    to: "programata", actor: "Agent AI", eventType: "programata",
    title: `Programat de agentul AI: ${fmtLong(slot.startsAt)}, ${fmtTime(slot.startsAt)}`,
    detail: `${slot.place} · ${slot.doctor}`,
    patch: { scheduledAt: slot.startsAt, scheduledPlace: slot.place },
  });
  await audit({ actor: "Agent AI", role: "agent", action: "programare.agent", subject: ctx.patient.id, purpose: "Programare la specialist cerută de pacient în apel", data: `Trimitere ${r.id}, loc ${slot.id}` });
  return { succes: true, confirmare: `Programat: ${describeSlot(slot, now)}.`, mesaj: "Confirmă pacientului data, ora și locul." };
}

export async function noteazaBariera(input: ToolInput): Promise<ToolResult> {
  const ctx = input.referral_id ? await getCallContext(input.referral_id) : null;
  if (!ctx) return { succes: false, mesaj: "Nu am găsit trimiterea." };
  const tip = normalizeBarrier(input.tip);
  const detalii = String(input.detalii ?? "").slice(0, 500) || null;
  await touchCall(ctx.referral.id, input.conversation_id);
  await db.update(schema.referrals).set({ barrier: tip, barrierNote: detalii }).where(eq(schema.referrals.id, ctx.referral.id));
  await addEvent({
    referralId: ctx.referral.id, patientId: ctx.patient.id, type: "bariera", actor: "Agent AI",
    title: `Barieră notată: ${tip}`, detail: detalii, payload: { tip },
  });
  await publish({ kind: "referral.changed", referralId: ctx.referral.id, patientId: ctx.patient.id, data: { from: ctx.referral.status, to: ctx.referral.status, barrier: tip } });
  await audit({ actor: "Agent AI", role: "agent", action: "bariera.agent", subject: ctx.patient.id, purpose: "Notare motiv neprogramare", data: `Barieră: ${tip}` });
  return { succes: true, mesaj: "Am notat motivul." };
}

export async function escaladeazaLaMedic(input: ToolInput): Promise<ToolResult> {
  const ctx = input.referral_id ? await getCallContext(input.referral_id) : null;
  if (!ctx) return { succes: false, mesaj: "Nu am găsit trimiterea." };
  const motiv = String(input.motiv ?? "").slice(0, 600) || "Pacientul a raportat simptome noi sau agravare.";
  await touchCall(ctx.referral.id, input.conversation_id);
  await changeReferralStatus(ctx.referral.id, {
    to: ctx.referral.status, actor: "Agent AI", eventType: "escaladata",
    title: "Predat imediat medicului de familie", detail: motiv, patch: { escalated: true },
  });
  await audit({ actor: "Agent AI", role: "agent", action: "escaladare.agent", subject: ctx.patient.id, purpose: "Predare imediată către medic: simptome noi/agravare raportate de pacient", data: "Motiv raportat (text liber)" });
  return { succes: true, mesaj: "Medicul a fost anunțat imediat. Spune pacientului că medicul îl va contacta și că, dacă este o urgență, trebuie să sune la 112. Nu da sfaturi medicale." };
}

export async function detaliiTrimitere(input: ToolInput): Promise<ToolResult> {
  const ctx = input.referral_id ? await getCallContext(input.referral_id) : null;
  if (!ctx) return { succes: false, mesaj: "Nu am găsit trimiterea." };
  const r = ctx.referral;
  const now = await nowDemo();
  const zileRamase = Math.max(0, Math.ceil(diffDays(r.expiresAt, now)));
  await touchCall(r.id, input.conversation_id);
  return {
    succes: true,
    specialitate: r.specialty,
    prioritate: r.priority === "normala" ? "normală" : r.priority === "urgenta" ? "urgentă" : "oncologică",
    emisa_la: fmtLong(r.issuedAt),
    valabila_pana_la: fmtLong(r.expiresAt),
    zile_ramase: zileRamase,
    stare: r.status === "programata" ? "programată" : r.status === "emisa" ? "neprogramată încă" : r.status,
    programare: r.scheduledAt ? `${fmtLong(r.scheduledAt)}, ora ${fmtTime(r.scheduledAt)}, la ${r.scheduledPlace}` : null,
    bariera_notata: r.barrier ?? null,
    acte_necesare: ["biletul de trimitere", "buletinul", "dovada de asigurat", "analize sau scrisori medicale anterioare, dacă există"],
    mesaj: "Spune pacientului doar ce e relevant pentru întrebarea lui.",
  };
}

export async function noteazaIntrebare(input: ToolInput): Promise<ToolResult> {
  const ctx = input.referral_id ? await getCallContext(input.referral_id) : null;
  if (!ctx) return { succes: false, mesaj: "Nu am găsit trimiterea." };
  const intrebare = String(input.intrebare ?? "").slice(0, 600) || "Pacientul a cerut să fie contactat de cabinet.";
  const urgenta = String(input.urgenta ?? "normala") === "astazi" ? "astazi" : "normala";
  await touchCall(ctx.referral.id, input.conversation_id);
  await addEvent({
    referralId: ctx.referral.id, patientId: ctx.patient.id, type: "intrebare", actor: "Agent AI",
    title: urgenta === "astazi" ? "Întrebare de la pacient — de revenit AZI" : "Întrebare de la pacient pentru cabinet",
    detail: intrebare, payload: { urgenta },
  });
  await publish({ kind: "referral.changed", referralId: ctx.referral.id, patientId: ctx.patient.id, data: { from: ctx.referral.status, to: ctx.referral.status, question: true } });
  await audit({ actor: "Agent AI", role: "agent", action: "intrebare.agent", subject: ctx.patient.id, purpose: "Întrebare a pacientului predată cabinetului (fără răspuns medical din partea agentului)", data: "Întrebare (text liber)" });
  return { succes: true, mesaj: "Am notat întrebarea; cabinetul îl va contacta pe pacient. Spune-i asta și revino la trimitere." };
}

export async function solicitaReapelare(input: ToolInput): Promise<ToolResult> {
  const ctx = input.referral_id ? await getCallContext(input.referral_id) : null;
  if (!ctx) return { succes: false, mesaj: "Nu am găsit trimiterea." };
  const interval = String(input.interval ?? "").slice(0, 200) || "la un moment mai potrivit";
  await touchCall(ctx.referral.id, input.conversation_id);
  await addEvent({
    referralId: ctx.referral.id, patientId: ctx.patient.id, type: "reapelare", actor: "Agent AI",
    title: "Pacientul cere să fie sunat înapoi", detail: `Interval dorit: ${interval}`, payload: { interval },
  });
  await publish({ kind: "referral.changed", referralId: ctx.referral.id, patientId: ctx.patient.id, data: { from: ctx.referral.status, to: ctx.referral.status, callback: true } });
  await audit({ actor: "Agent AI", role: "agent", action: "reapelare.agent", subject: ctx.patient.id, purpose: "Cerere de reapelare a pacientului", data: `Interval: ${interval}` });
  return { succes: true, mesaj: `Am notat că vrea să fie sunat: ${interval}. Confirmă-i și încheie politicos.` };
}

export const TOOLS: Record<string, (i: ToolInput) => Promise<ToolResult>> = {
  cauta_locuri_disponibile: cautaLocuriDisponibile,
  programeaza,
  noteaza_bariera: noteazaBariera,
  escaladeaza_la_medic: escaladeazaLaMedic,
  detalii_trimitere: detaliiTrimitere,
  noteaza_intrebare: noteazaIntrebare,
  solicita_reapelare: solicitaReapelare,
};
