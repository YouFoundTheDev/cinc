import { NextResponse } from "next/server";
import { z } from "zod";
import { appendTranscript, getCall, updateCall } from "@/lib/voice/calls";

export const dynamic = "force-dynamic";

const body = z.object({
  conversationId: z.string().optional(),
  connected: z.boolean().optional(),
  lines: z.array(z.object({ role: z.enum(["agent", "pacient"]), text: z.string().min(1) })).optional(),
});

/** Folosit de sesiunea din browser (fallback): transcript live + legarea conversation_id de apel. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const call = await getCall(id);
  if (!call) return NextResponse.json({ error: "Apel inexistent" }, { status: 404 });
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Cerere invalidă" }, { status: 400 });
  if (parsed.data.conversationId || parsed.data.connected) {
    await updateCall(id, { ...(parsed.data.conversationId ? { conversationId: parsed.data.conversationId } : {}), ...(parsed.data.connected ? { status: "in_curs" } : {}) });
  }
  if (parsed.data.lines?.length) await appendTranscript(id, parsed.data.lines);
  return NextResponse.json({ ok: true });
}
