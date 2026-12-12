import { NextResponse } from "next/server";
import { audit } from "@/lib/audit";
import { requireSession } from "@/lib/auth/server";
import { getCallContext } from "@/lib/voice/context";
import { sendPatientSms } from "@/lib/voice/sms";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** SMS de reamintire trimis manual de cabinet (real doar către numerele permise; altfel simulat în timeline). */
export async function POST(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await requireSession();
  if ("error" in g) return g.error;
  const { id } = await ctx.params;
  const c = await getCallContext(id);
  if (!c) return NextResponse.json({ error: "Trimitere inexistentă" }, { status: 404 });
  const r = await sendPatientSms(id, `Reamintire trimisă de ${g.session.n}`);
  await audit({ actor: g.session.n, role: g.session.r, action: "sms.trimis", subject: c.patient.id, purpose: "SMS de reamintire a trimiterii", data: `Trimitere ${id}${r.simulated ? " (simulat)" : ""}` });
  return NextResponse.json(r);
}
