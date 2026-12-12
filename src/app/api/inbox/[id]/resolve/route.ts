import { NextResponse } from "next/server";
import { requireSession } from "@/lib/auth/server";
import { resolveInboxItem } from "@/lib/inbox";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await requireSession();
  if ("error" in g) return g.error;
  const { id } = await ctx.params;
  const eventId = Number(id.replace(/^e-/, ""));
  if (!Number.isInteger(eventId)) return NextResponse.json({ error: "Element invalid" }, { status: 400 });
  const body = (await req.json().catch(() => ({}))) as { note?: string };
  try {
    await resolveInboxItem(eventId, { name: g.session.n, role: g.session.r }, body.note);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 404 });
  }
}
