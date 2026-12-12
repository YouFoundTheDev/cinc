import { and, desc, eq, inArray } from "drizzle-orm";
import { audit } from "./audit";
import { db, schema } from "./db";
import { publish } from "./events/bus";
import { addEvent } from "./referrals/service";

export type InboxItem = {
  id: string; // "e-123" (eveniment) sau "h-xyz" (scrisoare HL7)
  kind: "escaladare" | "intrebare" | "reapelare" | "scrisoare";
  urgent: boolean;
  at: string;
  patientId: string; patientName: string; referralId: string | null; specialty: string | null;
  title: string; detail: string | null; link: string | null;
};

const KINDS = ["escaladata", "intrebare", "reapelare"] as const;

/** Ce are nevoie de atenția medicului: predările agentului AI și scrisorile de validat. Derivat din evenimente, fără schemă nouă. */
export async function getInbox(): Promise<InboxItem[]> {
  const [resolvedRows, patientRows, refRows, openEvents, pendingLetters] = await Promise.all([
    db.select().from(schema.events).where(eq(schema.events.type, "rezolvat")),
    db.select().from(schema.patients),
    db.select().from(schema.referrals),
    db.select().from(schema.events).where(inArray(schema.events.type, [...KINDS])).orderBy(desc(schema.events.at), desc(schema.events.id)),
    db.select().from(schema.hl7Messages).where(and(eq(schema.hl7Messages.status, "in_asteptare"), eq(schema.hl7Messages.valid, true))),
  ]);
  const resolvedIds = new Set(resolvedRows.map((e) => String((e.payload as { resolves?: number } | null)?.resolves ?? "")));
  const patients = new Map(patientRows.map((p) => [p.id, p]));
  const refs = new Map(refRows.map((r) => [r.id, r]));
  const items: InboxItem[] = [];

  for (const e of openEvents) {
    if (resolvedIds.has(String(e.id))) continue;
    const p = patients.get(e.patientId); const r = e.referralId ? refs.get(e.referralId) : null;
    if (!p) continue;
    items.push({
      id: `e-${e.id}`, kind: e.type === "escaladata" ? "escaladare" : (e.type as "intrebare" | "reapelare"),
      urgent: e.type === "escaladata" || (e.payload as { urgenta?: string } | null)?.urgenta === "astazi",
      at: e.at, patientId: p.id, patientName: `${p.firstName} ${p.lastName}`, referralId: e.referralId, specialty: r?.specialty ?? null,
      title: e.title, detail: e.detail, link: `/pacient/${p.id}`,
    });
  }
  for (const m of pendingLetters) {
    const r = m.referralId ? refs.get(m.referralId) : null; const p = r ? patients.get(r.patientId) : null;
    if (!p || !r) continue;
    items.push({
      id: m.id, kind: "scrisoare", urgent: false, at: m.receivedAt, patientId: p.id, patientName: `${p.firstName} ${p.lastName}`,
      referralId: r.id, specialty: r.specialty, title: `Scrisoare medicală nouă (${m.messageType}) de validat`,
      detail: "Rezumatul „Ce s-a schimbat” așteaptă validarea medicului.", link: `/hl7/${m.id}`,
    });
  }
  return items.sort((a, b) => Number(b.urgent) - Number(a.urgent) || b.at.localeCompare(a.at));
}

/** Marchează o predare ca rezolvată (ex. „Am sunat pacienta”). O escaladare rezolvată scoate trimiterea din alerta roșie. */
export async function resolveInboxItem(eventId: number, who: { name: string; role: string }, note?: string) {
  const [ev] = await db.select().from(schema.events).where(eq(schema.events.id, eventId));
  if (!ev || !(KINDS as readonly string[]).includes(ev.type)) throw new Error("Element inexistent");
  await addEvent({
    referralId: ev.referralId, patientId: ev.patientId, type: "rezolvat", actor: who.name,
    title: `Rezolvat: ${ev.title}`, detail: note?.trim() || "Marcat ca rezolvat de cabinet", payload: { resolves: eventId },
  });
  if (ev.type === "escaladata" && ev.referralId) {
    await db.update(schema.referrals).set({ escalated: false }).where(eq(schema.referrals.id, ev.referralId));
    await publish({ kind: "referral.changed", referralId: ev.referralId, patientId: ev.patientId, data: { resolved: true } });
  }
  await publish({ kind: "inbox.changed", patientId: ev.patientId });
  await audit({ actor: who.name, role: who.role, action: "inbox.rezolvat", subject: ev.patientId, purpose: "Predare de la agentul AI marcată ca rezolvată", data: `Eveniment ${ev.id} (${ev.type})` });
}
