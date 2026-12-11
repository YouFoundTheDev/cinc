import { asc, desc, eq } from "drizzle-orm";
import { db, schema } from "../db";
import { computeAlert, LEVEL_RANK, type Alert } from "../alerts";
import { ageOn } from "../format";
import { diffDays, getClockOffsetDays, nowDemo } from "../time";

export type BoardItem = {
  id: string;
  patientId: string;
  patientName: string;
  age: number;
  specialty: string;
  priority: "normala" | "urgenta" | "oncologica";
  reason: string;
  status: "emisa" | "programata" | "efectuata" | "scrisoare_primita" | "expirata" | "blocata";
  issuedAt: string;
  expiresAt: string;
  scheduledAt: string | null;
  scheduledPlace: string | null;
  performedAt: string | null;
  letterReceivedAt: string | null;
  barrier: string | null;
  blockedReason: string | null;
  escalated: boolean;
  pendingLetterId: string | null;
  updatedAt: string;
  daysSinceIssued: number;
  daysToExpiry: number;
  alert: Alert;
};

export type BoardData = {
  now: string;
  clockOffsetDays: number;
  items: BoardItem[];
  pendingLetters: { id: string; referralId: string; patientName: string; specialty: string; receivedAt: string; type: string }[];
  counts: { rosu: number; galben: number; verde: number; total: number };
};

export function getBoard(): BoardData {
  const now = nowDemo();
  const rows = db
    .select({ r: schema.referrals, p: schema.patients })
    .from(schema.referrals)
    .innerJoin(schema.patients, eq(schema.referrals.patientId, schema.patients.id))
    .all();

  const pending = db.select().from(schema.hl7Messages).where(eq(schema.hl7Messages.status, "in_asteptare")).all().filter((m) => m.valid && m.referralId);
  const pendingByRef = new Map(pending.map((m) => [m.referralId!, m.id]));
  const items: BoardItem[] = rows.map(({ r, p }) => ({
    id: r.id,
    patientId: p.id,
    patientName: `${p.firstName} ${p.lastName}`,
    age: ageOn(p.birthDate, now),
    specialty: r.specialty,
    priority: r.priority,
    reason: r.reason,
    status: r.status,
    issuedAt: r.issuedAt,
    expiresAt: r.expiresAt,
    scheduledAt: r.scheduledAt,
    scheduledPlace: r.scheduledPlace,
    performedAt: r.performedAt,
    letterReceivedAt: r.letterReceivedAt,
    barrier: r.barrier,
    blockedReason: r.blockedReason,
    escalated: r.escalated,
    pendingLetterId: pendingByRef.get(r.id) ?? null,
    updatedAt: r.updatedAt,
    daysSinceIssued: Math.floor(diffDays(now, r.issuedAt)),
    daysToExpiry: Math.ceil(diffDays(r.expiresAt, now)),
    alert: computeAlert(r, now),
  }));

  items.sort(
    (a, b) =>
      LEVEL_RANK[a.alert.level] - LEVEL_RANK[b.alert.level] ||
      (a.status === "scrisoare_primita" || (a.status === "emisa" && a.alert.level === "none")
        ? +new Date(b.status === "scrisoare_primita" ? b.updatedAt : b.issuedAt) - +new Date(a.status === "scrisoare_primita" ? a.updatedAt : a.issuedAt)
        : +new Date(a.expiresAt) - +new Date(b.expiresAt)),
  );

  const count = (l: string) => items.filter((i) => i.alert.level === l).length;
  return {
    now: now.toISOString(),
    clockOffsetDays: getClockOffsetDays(),
    items,
    pendingLetters: pending.map((m) => { const it = items.find((i) => i.id === m.referralId)!; return { id: m.id, referralId: m.referralId!, patientName: it.patientName, specialty: it.specialty, receivedAt: m.receivedAt, type: m.messageType }; }),
    counts: { rosu: count("rosu"), galben: count("galben"), verde: count("verde"), total: items.length },
  };
}

export type PatientFileData = {
  now: string;
  clockOffsetDays: number;
  patient: typeof schema.patients.$inferSelect & { age: number };
  referrals: (BoardItem & { events: (typeof schema.events.$inferSelect)[]; calls: (typeof schema.calls.$inferSelect)[] })[];
};

export function getPatientFile(patientId: string): PatientFileData | null {
  const patient = db.select().from(schema.patients).where(eq(schema.patients.id, patientId)).get();
  if (!patient) return null;
  const board = getBoard();
  const refs = board.items.filter((i) => i.patientId === patientId);
  const events = db.select().from(schema.events).where(eq(schema.events.patientId, patientId)).orderBy(asc(schema.events.at), asc(schema.events.id)).all();
  const calls = db.select().from(schema.calls).where(eq(schema.calls.patientId, patientId)).orderBy(desc(schema.calls.startedAt)).all();
  return {
    now: board.now,
    clockOffsetDays: board.clockOffsetDays,
    patient: { ...patient, age: ageOn(patient.birthDate, new Date(board.now)) },
    referrals: refs.map((r) => ({
      ...r,
      events: events.filter((e) => e.referralId === r.id),
      calls: calls.filter((c) => c.referralId === r.id),
    })),
  };
}
