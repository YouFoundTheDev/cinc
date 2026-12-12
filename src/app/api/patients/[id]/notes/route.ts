import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { requireSession } from "@/lib/auth/server";
import { db, schema } from "@/lib/db";
import { addEvent } from "@/lib/referrals/service";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const body = z.object({ text: z.string().trim().min(2, "Scrie o notă").max(800), referralId: z.string().optional() });

/** Notă a cabinetului în fișa pacientului (apare în timeline). */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await requireSession();
  if ("error" in g) return g.error;
  const { id } = await ctx.params;
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Date invalide" }, { status: 400 });
  const [p] = await db.select().from(schema.patients).where(eq(schema.patients.id, id));
  if (!p) return NextResponse.json({ error: "Pacient inexistent" }, { status: 404 });
  const ref = parsed.data.referralId ? (await db.select().from(schema.referrals).where(eq(schema.referrals.id, parsed.data.referralId)))[0] : null;
  await addEvent({ referralId: ref?.patientId === id ? ref.id : null, patientId: id, type: "nota", actor: g.session.n, title: "Notă a cabinetului", detail: parsed.data.text });
  await audit({ actor: g.session.n, role: g.session.r, action: "nota.adaugata", subject: id, purpose: "Notă adăugată în fișa pacientului", data: "Text liber (notă)" });
  return NextResponse.json({ ok: true });
}
