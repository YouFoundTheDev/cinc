import { db, schema } from "./db";
import { computeAlert } from "./alerts";
import { publish } from "./events/bus";
import { addEvent, changeReferralStatus } from "./referrals/service";
import { nowDemo } from "./time";

const stateKey = (id: string) => `alert:${id}`;

const TITLES = { rosu: "Alertă ROȘIE", galben: "Alertă GALBENĂ" } as const;

/**
 * Motorul de alerte. Rulează la fiecare mutare a ceasului demo, la citirea stării demo și periodic (local).
 *  1. Biletele neprogramate care au depășit valabilitatea → „expirată”.
 *  2. Orice trecere într-o nouă alertă roșie/galbenă produce un eveniment în timeline + SSE.
 * `silent` doar memorează starea curentă (folosit la reset, ca să nu apară alerte „vechi”).
 */
export async function runAlertTick(opts: { silent?: boolean } = {}) {
  const now = await nowDemo();
  const result = { expired: [] as string[], raised: [] as { id: string; level: string; code: string }[] };

  const [refs, states] = await Promise.all([db.select().from(schema.referrals), db.select().from(schema.appState)]);
  const lastCodes = new Map(states.filter((s) => s.key.startsWith("alert:")).map((s) => [s.key, s.value]));

  for (const r of refs) {
    let current = r;
    if (r.status === "emisa" && now > new Date(r.expiresAt)) {
      if (!opts.silent) {
        current = await changeReferralStatus(r.id, {
          to: "expirata", actor: "Sistem", eventType: "expirata",
          title: "Bilet expirat fără programare", detail: "Valabilitatea de 30 de zile a fost depășită",
        });
        result.expired.push(r.id);
      }
    }
    const alert = computeAlert(current, now);
    const prev = lastCodes.get(stateKey(r.id)) ?? null;
    if (prev === alert.code) continue;
    await db.insert(schema.appState).values({ key: stateKey(r.id), value: alert.code })
      .onConflictDoUpdate({ target: schema.appState.key, set: { value: alert.code } });
    if (opts.silent) continue;
    if (alert.level === "rosu" || alert.level === "galben") {
      await addEvent({
        referralId: r.id, patientId: r.patientId, type: "alerta", actor: "Sistem",
        title: `${TITLES[alert.level]}: ${alert.reason}`,
        detail: alert.level === "rosu" ? "Trimiterea necesită acțiune acum (apel pacient / reprogramare)." : "De urmărit în zilele următoare.",
        payload: { level: alert.level, code: alert.code },
      });
      await publish({ kind: "alert.raised", referralId: r.id, patientId: r.patientId, data: { level: alert.level, code: alert.code } });
      result.raised.push({ id: r.id, level: alert.level, code: alert.code });
    }
  }
  return result;
}

/** Pornește verificarea periodică (o dată pe proces). Pe serverless nu are efect fiabil; starea demo (`/api/demo/state`) rulează și ea motorul. */
export function ensureAlertScheduler() {
  const g = globalThis as unknown as { __cincTick?: ReturnType<typeof setInterval> };
  if (g.__cincTick) return;
  g.__cincTick = setInterval(() => { runAlertTick().catch((e) => console.warn("[alerte]", (e as Error).message)); }, 60_000);
}
