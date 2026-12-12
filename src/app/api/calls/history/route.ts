import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";

export const dynamic = "force-dynamic";

export type CallRow = {
  id: string; referralId: string; patientId: string; patientName: string; specialty: string;
  mode: string; status: string; startedAt: string; endedAt: string | null; outcome: string | null; summary: string | null;
  transcript: { role: string; text: string }[] | null; lines: number;
};

export async function getCallHistory(): Promise<CallRow[]> {
  return (await db.select({ c: schema.calls, p: schema.patients, r: schema.referrals }).from(schema.calls)
    .innerJoin(schema.patients, eq(schema.calls.patientId, schema.patients.id))
    .innerJoin(schema.referrals, eq(schema.calls.referralId, schema.referrals.id))
    .orderBy(desc(schema.calls.startedAt)))
    .map(({ c, p, r }) => ({
      id: c.id, referralId: c.referralId, patientId: c.patientId, patientName: `${p.firstName} ${p.lastName}`, specialty: r.specialty,
      mode: c.mode, status: c.status, startedAt: c.startedAt, endedAt: c.endedAt, outcome: c.outcome, summary: c.summary,
      transcript: c.transcript ?? null, lines: c.transcript?.length ?? 0,
    }));
}

export async function GET() {
  return NextResponse.json({ calls: await getCallHistory() }, { headers: { "Cache-Control": "no-store" } });
}
