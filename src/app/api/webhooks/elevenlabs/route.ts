import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { finishCall } from "@/lib/voice/calls";
import { verifyElevenLabsSignature } from "@/lib/voice/auth";

export const dynamic = "force-dynamic";

type Turn = { role: string; message?: string | null; time_in_call_secs?: number };

/**
 * Webhook post-apel ElevenLabs. Semnătura HMAC (antetul ElevenLabs-Signature) este verificată cu
 * secretul din ELEVENLABS_WEBHOOK_SECRET. Evenimente: post_call_transcription, call_initiation_failure.
 */
export async function POST(req: Request) {
  const secret = process.env.ELEVENLABS_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Webhook neconfigurat (lipsește ELEVENLABS_WEBHOOK_SECRET)" }, { status: 503 });
  const raw = await req.text();
  const sig = req.headers.get("elevenlabs-signature") ?? "";
  if (!verifyElevenLabsSignature(raw, sig, secret)) return NextResponse.json({ error: "Semnătură invalidă" }, { status: 401 });
  const event = JSON.parse(raw) as { type: string; data: Record<string, unknown> };

  const data = event.data as { conversation_id?: string; transcript?: Turn[]; analysis?: { transcript_summary?: string; call_successful?: string }; metadata?: { termination_reason?: string } };
  const conversationId = data.conversation_id;
  const call = conversationId ? db.select().from(schema.calls).where(eq(schema.calls.conversationId, conversationId)).get() : null;
  if (!call) return NextResponse.json({ received: true, matched: false });

  if (event.type === "post_call_transcription") {
    const transcript = (data.transcript ?? [])
      .filter((t) => t.message && t.message.trim())
      .map((t) => ({ role: t.role === "agent" ? ("agent" as const) : ("pacient" as const), text: t.message!, at: String(t.time_in_call_secs ?? "") }));
    await finishCall(call.id, { summary: data.analysis?.transcript_summary, transcript, outcome: data.analysis?.call_successful });
  } else if (event.type === "call_initiation_failure") {
    await finishCall(call.id, { noAnswer: true, outcome: "no-answer" });
  }
  return NextResponse.json({ received: true, matched: true });
}
