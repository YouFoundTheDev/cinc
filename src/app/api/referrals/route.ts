import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSession } from "@/lib/auth/server";
import { createReferral } from "@/lib/referrals/create";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const body = z.object({
  patientId: z.string().min(1),
  specialty: z.string().min(1),
  priority: z.enum(["normala", "urgenta", "oncologica"]),
  reason: z.string().trim().min(3, "Motivul este obligatoriu").max(300),
});

export async function POST(req: Request) {
  const g = await requireSession();
  if ("error" in g) return g.error;
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Date invalide" }, { status: 400 });
  try {
    return NextResponse.json({ ok: true, ...(await createReferral(parsed.data, { name: g.session.n, role: g.session.r })) }, { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 422 });
  }
}
