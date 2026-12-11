import { NextResponse } from "next/server";
import { getBoard } from "@/lib/referrals/queries";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json(getBoard(), { headers: { "Cache-Control": "no-store" } });
}
