import { eq } from "drizzle-orm";
import { db, schema } from "./db";

export const DAY_MS = 86_400_000;

/** Ceasul demo = ora reală + decalajul (în zile) setat din panoul D. */
export function getClockOffsetDays(): number {
  const row = db.select().from(schema.appState).where(eq(schema.appState.key, "clock_offset_days")).get();
  return row ? Number(row.value) : 0;
}

export function setClockOffsetDays(days: number) {
  db.insert(schema.appState)
    .values({ key: "clock_offset_days", value: String(days) })
    .onConflictDoUpdate({ target: schema.appState.key, set: { value: String(days) } })
    .run();
}

export function nowDemo(): Date {
  return new Date(Date.now() + getClockOffsetDays() * DAY_MS);
}

export function addDays(d: Date | string, days: number): Date {
  return new Date(new Date(d).getTime() + days * DAY_MS);
}

export function diffDays(a: Date | string, b: Date | string): number {
  return (new Date(a).getTime() - new Date(b).getTime()) / DAY_MS;
}
