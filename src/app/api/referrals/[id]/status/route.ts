import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSession } from "@/lib/auth/server";
import { changeReferralStatus } from "@/lib/referrals/service";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const body = z.object({
  to: z.enum(["emisa", "programata", "efectuata", "scrisoare_primita", "expirata", "blocata"]),
  title: z.string().min(1).optional(),
  detail: z.string().optional(),
  actor: z.string().optional(),
});

/** Mutare manuală de stare (dev/demo). Autentificarea pe roluri vine în faza 5. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await requireSession("medic");
  if ("error" in g) return g.error;
  const { id } = await ctx.params;
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  try {
    const r = await changeReferralStatus(id, {
      to: parsed.data.to,
      actor: parsed.data.actor ?? g.session.n,
      title: parsed.data.title ?? `Stare schimbată: ${parsed.data.to}`,
      detail: parsed.data.detail,
    });
    return NextResponse.json({ ok: true, status: r.status });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 404 });
  }
}
