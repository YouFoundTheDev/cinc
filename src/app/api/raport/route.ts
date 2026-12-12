import { NextResponse } from "next/server";
import { buildReport } from "@/lib/report";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json(buildReport(), { headers: { "Cache-Control": "no-store" } });
}
