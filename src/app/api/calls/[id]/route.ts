import { NextResponse } from "next/server";
import { and, asc, eq, gte } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { getCall, refreshFromRemote } from "@/lib/voice/calls";

export const dynamic = "force-dynamic";

export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  let call = await getCall(id);
  if (!call) return NextResponse.json({ error: "Apel inexistent" }, { status: 404 });
  // Apel telefonic deschis: reîmprospătăm din ElevenLabs aici (nu doar în interogarea din fundal, care rulează pe o singură
  // instanță și e limitată în timp), ca transcriptul și încheierea să apară indiferent pe ce instanță ajunge cererea.
  if (call.mode === "telefon" && call.conversationId && (call.status === "initiat" || call.status === "in_curs")) {
    try { await refreshFromRemote(id); call = (await getCall(id)) ?? call; } catch { /* arătăm ultima stare cunoscută */ }
  }
  const [pr] = await db.select({ patient: schema.patients, referral: schema.referrals }).from(schema.referrals)
    .innerJoin(schema.patients, eq(schema.referrals.patientId, schema.patients.id))
    .where(eq(schema.referrals.id, call.referralId));
  const events = await db.select().from(schema.events)
    .where(and(eq(schema.events.referralId, call.referralId), gte(schema.events.at, call.startedAt)))
    .orderBy(asc(schema.events.at), asc(schema.events.id));
  return NextResponse.json({
    call, events,
    patientName: `${pr.patient.firstName} ${pr.patient.lastName}`, patientId: pr.patient.id,
    specialty: pr.referral.specialty, referralStatus: pr.referral.status,
  }, { headers: { "Cache-Control": "no-store" } });
}
