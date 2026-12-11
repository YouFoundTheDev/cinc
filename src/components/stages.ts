import { CalendarCheck, FileOutput, MailCheck, Stethoscope, type LucideIcon } from "lucide-react";
import type { BoardItem } from "@/lib/referrals/queries";

export type StageKey = "emisa" | "programata" | "efectuata" | "scrisoare_primita";

export const STAGES: { key: StageKey; label: string; hint: string; progress: number; icon: LucideIcon }[] = [
  { key: "emisa", label: "Emisă", hint: "Biletul a plecat de la cabinet", progress: 0.25, icon: FileOutput },
  { key: "programata", label: "Programată", hint: "Pacientul are loc la specialist", progress: 0.5, icon: CalendarCheck },
  { key: "efectuata", label: "Efectuată", hint: "Consult făcut, scrisoarea lipsește", progress: 0.75, icon: Stethoscope },
  { key: "scrisoare_primita", label: "Scrisoare primită", hint: "Circuit închis", progress: 1, icon: MailCheck },
];

export const STATUS_LABEL: Record<BoardItem["status"], string> = {
  emisa: "Emisă", programata: "Programată", efectuata: "Efectuată",
  scrisoare_primita: "Scrisoare primită", expirata: "Expirată", blocata: "Blocată",
};
