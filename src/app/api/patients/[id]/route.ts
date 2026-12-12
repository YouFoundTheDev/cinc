import { NextResponse } from "next/server";
import { audit } from "@/lib/audit";
import { getSession } from "@/lib/auth/server";
import { getPatientFile } from "@/lib/referrals/queries";

export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const data = await getPatientFile(id);
  if (!data) return NextResponse.json({ error: "Pacient inexistent" }, { status: 404 });
  if (!req.headers.get("x-cinc-refresh")) {
    const s = await getSession();
    await audit({ actor: s?.n ?? "necunoscut", role: s?.r ?? "necunoscut", action: "fisa.vizualizare_api", subject: id, purpose: "Acces la datele fișei prin API", data: "Fișă pacient" });
  }
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}
