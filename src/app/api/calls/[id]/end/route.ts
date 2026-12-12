import { NextResponse } from "next/server";
import { finishCall, getCall } from "@/lib/voice/calls";

export const dynamic = "force-dynamic";

/** Încheiere manuală (simulare / browser). Pentru telefon, finalul vine prin webhook. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!(await getCall(id))) return NextResponse.json({ error: "Apel inexistent" }, { status: 404 });
  const body = (await req.json().catch(() => ({}))) as { summary?: string };
  await finishCall(id, { summary: body.summary, outcome: "închis manual" });
  return NextResponse.json({ ok: true });
}
