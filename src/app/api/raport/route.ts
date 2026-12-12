import { NextResponse } from "next/server";
import { buildReport } from "@/lib/report";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(await buildReport(), { headers: { "Cache-Control": "no-store" } });
}
