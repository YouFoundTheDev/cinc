import { NextResponse } from "next/server";
import { and, asc, eq, gte } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { getCall } from "@/lib/voice/calls";

export const dynamic = "force-dynamic";

export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const call = getCall(id);
  if (!call) return NextResponse.json({ error: "Apel inexistent" }, { status: 404 });
  const patient = db.select().from(schema.patients).where(eq(schema.patients.id, call.patientId)).get()!;
  const referral = db.select().from(schema.referrals).where(eq(schema.referrals.id, call.referralId)).get()!;
  const events = db.select().from(schema.events)
    .where(and(eq(schema.events.referralId, call.referralId), gte(schema.events.at, call.startedAt)))
    .orderBy(asc(schema.events.at), asc(schema.events.id)).all();
  return NextResponse.json({
    call, events,
    patientName: `${patient.firstName} ${patient.lastName}`, patientId: patient.id,
    specialty: referral.specialty, referralStatus: referral.status,
  }, { headers: { "Cache-Control": "no-store" } });
}
