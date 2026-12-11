import { NextResponse } from "next/server";
import { rejectLetter } from "@/lib/hl7/ingest";
import { CABINET } from "@/lib/seed/data";

export const dynamic = "force-dynamic";

export async function POST(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  try {
    rejectLetter(id, { name: CABINET.doctorName });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 404 });
  }
}
