import { eq } from "drizzle-orm";
import { db, ready, schema } from "./db";

export const DAY_MS = 86_400_000;

/** Ceasul demo = ora reală + decalajul (în zile) setat din panoul D. Stocat în baza de date (comun tuturor instanțelor). */
export async function getClockOffsetDays(): Promise<number> {
  await ready;
  const [row] = await db.select().from(schema.appState).where(eq(schema.appState.key, "clock_offset_days"));
  return row ? Number(row.value) : 0;
}

export async function setClockOffsetDays(days: number): Promise<void> {
  await ready;
  await db.insert(schema.appState)
    .values({ key: "clock_offset_days", value: String(days) })
    .onConflictDoUpdate({ target: schema.appState.key, set: { value: String(days) } });
}

export async function nowDemo(): Promise<Date> {
  return new Date(Date.now() + (await getClockOffsetDays()) * DAY_MS);
}

export function addDays(d: Date | string, days: number): Date {
  return new Date(new Date(d).getTime() + days * DAY_MS);
}

export function diffDays(a: Date | string, b: Date | string): number {
  return (new Date(a).getTime() - new Date(b).getTime()) / DAY_MS;
}
