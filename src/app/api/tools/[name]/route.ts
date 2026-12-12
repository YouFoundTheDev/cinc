import { NextResponse } from "next/server";
import { toolsAuthorized } from "@/lib/voice/auth";
import { TOOLS } from "@/lib/voice/tools";

export const dynamic = "force-dynamic";

/** Server tools pentru agentul ElevenLabs (apelate prin tunelul public). Protejate cu secret partajat. */
export async function POST(req: Request, ctx: { params: Promise<{ name: string }> }) {
  if (!toolsAuthorized(req)) return NextResponse.json({ error: "Neautorizat" }, { status: 401 });
  const { name } = await ctx.params;
  const tool = TOOLS[name];
  if (!tool) return NextResponse.json({ error: `Tool necunoscut: ${name}` }, { status: 404 });
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  try {
    return NextResponse.json(await tool(body));
  } catch (e) {
    return NextResponse.json({ succes: false, mesaj: `Eroare: ${(e as Error).message}` }, { status: 500 });
  }
}
