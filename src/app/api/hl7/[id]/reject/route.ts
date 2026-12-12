import { NextResponse } from "next/server";
import { audit } from "@/lib/audit";
import { requireSession } from "@/lib/auth/server";
import { getMessage, rejectLetter } from "@/lib/hl7/ingest";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await requireSession("medic");
  if ("error" in g) return g.error;
  const { id } = await ctx.params;
  try {
    await rejectLetter(id, { name: g.session.n });
    await audit({ actor: g.session.n, role: g.session.r, action: "rezumat.respins", subject: (await getMessage(id))?.referralId ?? null, purpose: "Respingere rezumat „Ce s-a schimbat”", data: `Mesaj ${id}` });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 404 });
  }
}
