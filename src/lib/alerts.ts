import { diffDays } from "./time";

export type AlertLevel = "rosu" | "galben" | "verde" | "none";
export type ReferralStatus = "emisa" | "programata" | "efectuata" | "scrisoare_primita" | "expirata" | "blocata";
export type Priority = "normala" | "urgenta" | "oncologica";

export type AlertInput = {
  status: ReferralStatus;
  priority: Priority;
  issuedAt: string;
  expiresAt: string;
  performedAt: string | null;
  escalated?: boolean;
};

export type Alert = { level: AlertLevel; reason: string; code: string };

export const RED_AFTER_DAYS = 7;
export const EXPIRY_WARNING_DAYS = 5;
export const LETTER_OVERDUE_DAYS = 10;

const plural = (n: number, one: string, many: string) => (n === 1 ? `1 ${one}` : `${n} ${many}`);
const zile = (n: number) => plural(n, "zi", "zile");

/**
 * Prioritizare automată (pură, testabilă):
 *  ROȘU   = urgentă/oncologică neprogramată după 7 zile
 *  GALBEN = expiră în ≤5 zile fără programare, SAU efectuată fără scrisoare după 10 zile,
 *           SAU urgentă/oncologică programată dar încă în urmărire (decizie de scenariu)
 *  VERDE  = circuit închis
 */
export function computeAlert(r: AlertInput, now: Date): Alert {
  // Predat medicului de agentul vocal (simptome noi / agravare) → ROȘU până la închiderea circuitului
  if (r.escalated && (r.status === "emisa" || r.status === "programata" || r.status === "efectuata")) {
    return { level: "rosu", reason: "Predat medicului · simptome raportate de pacient", code: "escaladata" };
  }
  switch (r.status) {
    case "scrisoare_primita":
      return { level: "verde", reason: "Circuit închis", code: "inchis" };
    case "expirata":
      return { level: "none", reason: "Bilet expirat", code: "expirata" };
    case "blocata":
      return { level: "none", reason: "Trimitere blocată", code: "blocata" };
    case "emisa": {
      const age = Math.floor(diffDays(now, r.issuedAt));
      const toExpiry = Math.ceil(diffDays(r.expiresAt, now));
      if (r.priority !== "normala" && age >= RED_AFTER_DAYS) {
        return { level: "rosu", reason: `${r.priority === "oncologica" ? "Oncologică" : "Urgentă"} · neprogramată de ${zile(age)}`, code: "neprogramata_urgenta" };
      }
      if (toExpiry <= EXPIRY_WARNING_DAYS) {
        return { level: "galben", reason: toExpiry <= 0 ? "Expiră astăzi" : `Expiră în ${zile(toExpiry)}`, code: "expira_curand" };
      }
      return { level: "none", reason: age === 0 ? "Emisă azi · încă neprogramată" : `Neprogramată de ${zile(age)}`, code: "asteptare" };
    }
    case "programata":
      if (r.priority !== "normala") return { level: "galben", reason: "Programată · în urmărire până la scrisoare", code: "in_urmarire" };
      return { level: "none", reason: "Programată", code: "programata" };
    case "efectuata": {
      const since = r.performedAt ? Math.floor(diffDays(now, r.performedAt)) : 0;
      if (since > LETTER_OVERDUE_DAYS) {
        return { level: "galben", reason: `Efectuată, fără scrisoare de ${zile(since)}`, code: "scrisoare_intarziata" };
      }
      return { level: "none", reason: `Efectuată · scrisoare așteptată (${zile(since)})`, code: "asteapta_scrisoare" };
    }
  }
}

export const LEVEL_RANK: Record<AlertLevel, number> = { rosu: 0, galben: 1, none: 2, verde: 3 };
