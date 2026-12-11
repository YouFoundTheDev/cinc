import { eq } from "drizzle-orm";
import { db, schema } from "./db";
import { computeAlert } from "./alerts";
import { publish } from "./events/bus";
import { addEvent, changeReferralStatus } from "./referrals/service";
import { nowDemo } from "./time";

const stateKey = (id: string) => `alert:${id}`;

function lastAlertCode(id: string): string | null {
  return db.select().from(schema.appState).where(eq(schema.appState.key, stateKey(id))).get()?.value ?? null;
}
function saveAlertCode(id: string, code: string) {
  db.insert(schema.appState).values({ key: stateKey(id), value: code })
    .onConflictDoUpdate({ target: schema.appState.key, set: { value: code } }).run();
}

const TITLES = { rosu: "Alertă ROȘIE", galben: "Alertă GALBENĂ" } as const;

/**
 * Motorul de alerte. Rulează la fiecare mutare a ceasului demo și periodic.
 *  1. Biletele neprogramate care au depășit valabilitatea → „expirată”.
 *  2. Orice trecere într-o nouă alertă roșie/galbenă produce un eveniment în timeline + SSE.
 * `silent` doar memorează starea curentă (folosit la reset, ca să nu apară alerte „vechi”).
 */
export function runAlertTick(opts: { silent?: boolean } = {}) {
  const now = nowDemo();
  const result = { expired: [] as string[], raised: [] as { id: string; level: string; code: string }[] };

  for (const r of db.select().from(schema.referrals).all()) {
    let current = r;
    if (r.status === "emisa" && now > new Date(r.expiresAt)) {
      if (!opts.silent) {
        changeReferralStatus(r.id, {
          to: "expirata", actor: "Sistem", eventType: "expirata",
          title: "Bilet expirat fără programare", detail: "Valabilitatea de 30 de zile a fost depășită",
        });
        result.expired.push(r.id);
        current = db.select().from(schema.referrals).where(eq(schema.referrals.id, r.id)).get()!;
      }
    }
    const alert = computeAlert(current, now);
    const prev = lastAlertCode(r.id);
    if (prev === alert.code) continue;
    saveAlertCode(r.id, alert.code);
    if (opts.silent) continue;
    if (alert.level === "rosu" || alert.level === "galben") {
      addEvent({
        referralId: r.id, patientId: r.patientId, type: "alerta", actor: "Sistem",
        title: `${TITLES[alert.level]}: ${alert.reason}`,
        detail: alert.level === "rosu" ? "Trimiterea necesită acțiune acum (apel pacient / reprogramare)." : "De urmărit în zilele următoare.",
        payload: { level: alert.level, code: alert.code },
      });
      publish({ kind: "alert.raised", referralId: r.id, patientId: r.patientId, data: { level: alert.level, code: alert.code } });
      result.raised.push({ id: r.id, level: alert.level, code: alert.code });
    }
  }
  return result;
}

/** Pornește verificarea periodică (o dată pe proces). */
export function ensureAlertScheduler() {
  const g = globalThis as unknown as { __cincTick?: ReturnType<typeof setInterval> };
  if (g.__cincTick) return;
  g.__cincTick = setInterval(() => { try { runAlertTick(); } catch (e) { console.warn("[alerte]", (e as Error).message); } }, 60_000);
}
