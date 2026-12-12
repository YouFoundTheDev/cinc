import { NextResponse } from "next/server";
import { getCall } from "@/lib/voice/calls";
import { buildDynamicVariables, getCallContext } from "@/lib/voice/context";
import { elevenLabsConfigured, getBrowserSignedUrl } from "@/lib/voice/elevenlabs";

export const dynamic = "force-dynamic";

/** Sesiune pentru fallback-ul din browser: URL semnat + variabilele dinamice (aceleași ca la telefon). */
export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const call = await getCall(id);
  if (!call) return NextResponse.json({ error: "Apel inexistent" }, { status: 404 });
  if (!elevenLabsConfigured()) return NextResponse.json({ error: "Lipsesc cheile ElevenLabs" }, { status: 503 });
  const c = (await getCallContext(call.referralId))!;
  try {
    return NextResponse.json({ signedUrl: await getBrowserSignedUrl(), dynamicVariables: buildDynamicVariables(c) });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
