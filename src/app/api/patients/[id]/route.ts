import { NextResponse } from "next/server";
import { getPatientFile } from "@/lib/referrals/queries";

export const dynamic = "force-dynamic";

export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const data = getPatientFile(id);
  if (!data) return NextResponse.json({ error: "Pacient inexistent" }, { status: 404 });
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}
