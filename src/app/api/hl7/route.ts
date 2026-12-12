import { NextResponse, after } from "next/server";
import { desc } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { ingestHl7 } from "@/lib/hl7/ingest";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Endpoint HL7 v2 (text simplu / ER7): primește ADT^A03, MDM^T02 sau ORU^R01 și răspunde cu un ACK HL7
 * (MSA|AA = acceptat, MSA|AE = respins). Conținutul brut se trimite ca body `text/plain`.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  if (!raw.trim()) return new NextResponse("Corp gol", { status: 400 });
  const r = await ingestHl7(raw);
  after(r.summaryDone); // rezumatul Claude se termină după ACK (serverless: nu se pierde)
  return new NextResponse(r.ack.replace(/\r/g, "\r\n"), {
    status: r.valid ? 200 : 422,
    headers: { "Content-Type": "x-application/hl7-v2+er7; charset=utf-8", "X-Message-Id": r.messageId },
  });
}

export async function GET() {
  const rows = await db.select().from(schema.hl7Messages).orderBy(desc(schema.hl7Messages.receivedAt));
  return NextResponse.json(rows.map((m) => ({ id: m.id, type: m.messageType, status: m.status, valid: m.valid, receivedAt: m.receivedAt, referralId: m.referralId })));
}
