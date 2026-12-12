import { NextResponse, after } from "next/server";
import { z } from "zod";
import { ingestHl7 } from "@/lib/hl7/ingest";
import { buildDischargeMessages } from "@/lib/hl7/samples";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Panoul demo: trimite prin conectorul HL7 mesajul de externare (ADT^A03), apoi scrisoarea (MDM^T02). */
export async function POST(req: Request) {
  const parsed = z.object({ referralId: z.string().default("r-001") }).safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Cerere invalidă" }, { status: 400 });
  try {
    const { adt, mdm } = await buildDischargeMessages(parsed.data.referralId);
    const a = await ingestHl7(adt);
    if (!a.valid) return NextResponse.json({ error: a.errors.join("; ") }, { status: 422 });
    await new Promise((r) => setTimeout(r, Number(process.env.HL7_DEMO_GAP_MS ?? 1800)));
    const b = await ingestHl7(mdm);
    after(b.summaryDone);
    if (!b.valid) return NextResponse.json({ error: b.errors.join("; ") }, { status: 422 });
    return NextResponse.json({ adtId: a.messageId, letterId: b.messageId, referralId: parsed.data.referralId });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 404 });
  }
}
