import { NextResponse } from "next/server";
import { finishCall, getCall } from "@/lib/voice/calls";

export const dynamic = "force-dynamic";

/** Încheiere manuală (simulare / browser). Pentru telefon, finalul vine prin webhook. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const call = await getCall(id);
  if (!call) return NextResponse.json({ error: "Apel inexistent" }, { status: 404 });
  // apelul telefonic real se încheie doar prin ElevenLabs (webhook / interogare): altfel aplicația ar marca „nu a răspuns” cât timp convorbirea continuă
  if (call.mode === "telefon") return NextResponse.json({ ok: true, ignored: "apel telefonic: starea vine de la ElevenLabs" });
  const body = (await req.json().catch(() => ({}))) as { summary?: string };
  await finishCall(id, { summary: body.summary, outcome: "închis manual" });
  return NextResponse.json({ ok: true });
}
