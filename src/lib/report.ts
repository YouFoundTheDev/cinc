import { db, schema } from "./db";
import { diffDays } from "./time";

export type Report = {
  total: number;
  byStatus: Record<string, number>;
  closureRate: number; // % din trimiterile care nu mai sunt „în așteptare” sau „în curs”
  avgDaysToSchedule: number | null;
  avgDaysToClose: number | null;
  urgentScheduledIn7: { ok: number; of: number };
  funnel: { label: string; n: number }[];
  barriers: { label: string; n: number }[];
  bySpecialty: { specialty: string; total: number; open: number; closed: number; lost: number }[];
  calls: { total: number; completed: number; noAnswer: number; scheduledByAgent: number; escalated: number; questions: number };
  alerts: number;
};

const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);

/** Indicatori de impact, calculați din datele reale ale aplicației. */
export async function buildReport(): Promise<Report> {
  const [refs, events, calls] = await Promise.all([
    db.select().from(schema.referrals),
    db.select().from(schema.events),
    db.select().from(schema.calls),
  ]);
  const byStatus: Record<string, number> = {};
  for (const r of refs) byStatus[r.status] = (byStatus[r.status] ?? 0) + 1;

  const firstOf = (type: string) => {
    const m = new Map<string, string>();
    for (const e of events.filter((x) => x.type === type && x.referralId).sort((a, b) => a.at.localeCompare(b.at))) if (!m.has(e.referralId!)) m.set(e.referralId!, e.at);
    return m;
  };
  const sched = firstOf("programata"), closed = firstOf("scrisoare_primita");
  const toSchedule = refs.filter((r) => sched.has(r.id)).map((r) => diffDays(sched.get(r.id)!, r.issuedAt));
  const toClose = refs.filter((r) => closed.has(r.id)).map((r) => diffDays(closed.get(r.id)!, r.issuedAt));
  const prio = refs.filter((r) => r.priority !== "normala" && sched.has(r.id));
  const ok7 = prio.filter((r) => diffDays(sched.get(r.id)!, r.issuedAt) <= 7).length;

  const everScheduled = refs.filter((r) => sched.has(r.id) || ["programata", "efectuata", "scrisoare_primita"].includes(r.status)).length;
  const done = refs.filter((r) => ["efectuata", "scrisoare_primita"].includes(r.status)).length;
  const letters = byStatus.scrisoare_primita ?? 0;

  const barrierMap = new Map<string, number>();
  for (const r of refs) if (r.barrier) barrierMap.set(r.barrier, (barrierMap.get(r.barrier) ?? 0) + 1);

  const specs = new Map<string, { total: number; open: number; closed: number; lost: number }>();
  for (const r of refs) {
    const s = specs.get(r.specialty) ?? { total: 0, open: 0, closed: 0, lost: 0 };
    s.total++;
    if (r.status === "scrisoare_primita") s.closed++; else if (r.status === "expirata" || r.status === "blocata") s.lost++; else s.open++;
    specs.set(r.specialty, s);
  }

  const agentScheduled = new Set(events.filter((e) => e.type === "programata" && e.actor === "Agent AI").map((e) => e.referralId));
  const finished = refs.filter((r) => r.status !== "emisa" && r.status !== "programata" && r.status !== "efectuata").length;

  return {
    total: refs.length, byStatus,
    closureRate: refs.length ? Math.round((finished === 0 ? 0 : (letters / Math.max(1, finished))) * 100) : 0,
    avgDaysToSchedule: avg(toSchedule), avgDaysToClose: avg(toClose),
    urgentScheduledIn7: { ok: ok7, of: prio.length },
    funnel: [
      { label: "Bilete emise", n: refs.length },
      { label: "Programate", n: everScheduled },
      { label: "Efectuate", n: done },
      { label: "Scrisoare primită", n: letters },
    ],
    barriers: [...barrierMap.entries()].map(([label, n]) => ({ label, n })).sort((a, b) => b.n - a.n),
    bySpecialty: [...specs.entries()].map(([specialty, v]) => ({ specialty, ...v })).sort((a, b) => b.total - a.total),
    calls: {
      total: calls.length, completed: calls.filter((c) => c.status === "incheiat").length,
      noAnswer: calls.filter((c) => c.status === "fara_raspuns").length, scheduledByAgent: agentScheduled.size,
      escalated: events.filter((e) => e.type === "escaladata").length, questions: events.filter((e) => e.type === "intrebare").length,
    },
    alerts: events.filter((e) => e.type === "alerta").length,
  };
}
