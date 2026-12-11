import { NextResponse } from "next/server";
import { ensureAlertScheduler } from "@/lib/alerts-engine";
import { fhirAvailable } from "@/lib/fhir/client";
import { getClockOffsetDays, nowDemo } from "@/lib/time";

export const dynamic = "force-dynamic";

export async function GET() {
  ensureAlertScheduler();
  return NextResponse.json({ clockOffsetDays: getClockOffsetDays(), now: nowDemo().toISOString(), fhir: await fhirAvailable() });
}
