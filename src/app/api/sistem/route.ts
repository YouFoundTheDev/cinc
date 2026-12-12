import { NextResponse } from "next/server";
import { runHealthChecks } from "@/lib/health";

export const dynamic = "force-dynamic";

export async function GET() {
  const checks = await runHealthChecks();
  return NextResponse.json({ checks, ready: !checks.some((c) => c.status === "fail"), at: new Date().toISOString() }, { headers: { "Cache-Control": "no-store" } });
}
