import { NextResponse } from "next/server";
import { audit } from "@/lib/audit";
import { requireSession } from "@/lib/auth/server";
import { validateLetter } from "@/lib/hl7/ingest";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Doar medicul poate valida rezumatul și închide circuitul. */
export async function POST(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await requireSession("medic");
  if ("error" in g) return g.error;
  const { id } = await ctx.params;
  try {
    const r = await validateLetter(id, { name: g.session.n });
    await audit({ actor: g.session.n, role: g.session.r, action: "rezumat.validat", subject: r.patientId, purpose: "Validare rezumat „Ce s-a schimbat” și închidere circuit", data: `Mesaj ${id}; actualizare medicație/afecțiuni; trimitere ${r.referralId}` });
    return NextResponse.json({ ok: true, ...r });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 409 });
  }
}
