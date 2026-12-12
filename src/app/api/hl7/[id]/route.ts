import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { parseHl7 } from "@/lib/hl7/parser";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const [m] = await db.select().from(schema.hl7Messages).where(eq(schema.hl7Messages.id, id));
  if (!m) return NextResponse.json({ error: "Mesaj inexistent" }, { status: 404 });
  const [referral] = m.referralId ? await db.select().from(schema.referrals).where(eq(schema.referrals.id, m.referralId)) : [];
  const [patient] = referral ? await db.select().from(schema.patients).where(eq(schema.patients.id, referral.patientId)) : [];
  // mesajele surori (ADT + MDM) ale aceleiași trimiteri, pentru tab-uri
  const siblings = m.referralId
    ? (await db.select().from(schema.hl7Messages).where(eq(schema.hl7Messages.referralId, m.referralId)))
        .map((s) => ({ id: s.id, type: s.messageType, status: s.status, receivedAt: s.receivedAt })).sort((a, b) => a.receivedAt.localeCompare(b.receivedAt) || a.id.localeCompare(b.id))
    : [];
  let segments: { index: number; name: string; fields: string[] }[] = [];
  try { segments = parseHl7(m.raw).segments.map((s) => ({ index: s.index, name: s.name, fields: s.fields })); } catch { /* mesaj invalid */ }
  return NextResponse.json({
    message: m, segments, siblings,
    patientName: patient ? `${patient.firstName} ${patient.lastName}` : null, patientId: patient?.id ?? null,
    specialty: referral?.specialty ?? null, referralStatus: referral?.status ?? null,
  }, { headers: { "Cache-Control": "no-store" } });
}
