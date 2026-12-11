import { createHash, timingSafeEqual } from "node:crypto";
import { CABINET } from "../seed/data";
import type { Role } from "./session";

export type UserAccount = { username: string; name: string; role: Role; envKey: string; devDefault: string };

export const ACCOUNTS: UserAccount[] = [
  { username: "medic", name: CABINET.doctorName, role: "medic", envKey: "DEMO_MEDIC_PASSWORD", devDefault: "medic-demo" },
  { username: "asistent", name: CABINET.nurseName, role: "asistent", envKey: "DEMO_ASISTENT_PASSWORD", devDefault: "asistent-demo" },
];

const h = (s: string) => createHash("sha256").update(s).digest();

/** Parolele vin din .env (DEMO_*_PASSWORD); dacă lipsesc, folosim valori de dezvoltare (afișate pe ecranul de login). */
export function checkCredentials(username: string, password: string): UserAccount | null {
  const acc = ACCOUNTS.find((a) => a.username === username.trim().toLowerCase());
  const expected = acc ? process.env[acc.envKey] || acc.devDefault : "";
  // comparăm mereu, ca timpul de răspuns să nu dezvăluie dacă utilizatorul există
  const ok = timingSafeEqual(h(password), h(expected || "\u0000"));
  return acc && ok ? acc : null;
}

export const usingDevDefaults = () => ACCOUNTS.some((a) => !process.env[a.envKey]);
