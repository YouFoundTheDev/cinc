import { NextResponse } from "next/server";
import { ensureAlertScheduler, runAlertTick } from "@/lib/alerts-engine";
import { fhirAvailable } from "@/lib/fhir/client";
import { getClockOffsetDays, nowDemo } from "@/lib/time";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET() {
  ensureAlertScheduler();
  // pe serverless nu există timer fiabil: motorul de alerte rulează și la citirea stării (idempotent)
  await runAlertTick().catch((e) => console.warn("[alerte]", (e as Error).message));
  const [clockOffsetDays, now, fhir] = await Promise.all([getClockOffsetDays(), nowDemo(), fhirAvailable()]);
  return NextResponse.json({ clockOffsetDays, now: now.toISOString(), fhir });
}
