import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { Hl7Screen, type Hl7Data } from "@/components/hl7-screen";
import { audit } from "@/lib/audit";
import { getSession } from "@/lib/auth/server";
import { db, schema } from "@/lib/db";
import { parseHl7 } from "@/lib/hl7/parser";

export const dynamic = "force-dynamic";

export default async function Hl7Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [m] = await db.select().from(schema.hl7Messages).where(eq(schema.hl7Messages.id, id));
  if (!m) notFound();
  const [referral] = m.referralId ? await db.select().from(schema.referrals).where(eq(schema.referrals.id, m.referralId)) : [];
  const [patient] = referral ? await db.select().from(schema.patients).where(eq(schema.patients.id, referral.patientId)) : [];
  const siblings = m.referralId
    ? (await db.select().from(schema.hl7Messages).where(eq(schema.hl7Messages.referralId, m.referralId)))
        .map((s) => ({ id: s.id, type: s.messageType, status: s.status, receivedAt: s.receivedAt })).sort((a, b) => a.receivedAt.localeCompare(b.receivedAt) || a.id.localeCompare(b.id))
    : [];
  let segments: Hl7Data["segments"] = [];
  try { segments = parseHl7(m.raw).segments.map((s) => ({ index: s.index, name: s.name, fields: s.fields })); } catch { /* invalid */ }
  const sess = await getSession();
  await audit({ actor: sess?.n ?? "necunoscut", role: sess?.r ?? "necunoscut", action: "hl7.vizualizare", subject: patient?.id ?? null, purpose: "Consultare mesaj HL7 și resurse FHIR", data: `${m.messageType} (${id})` });
  const data: Hl7Data = { message: m, segments, siblings, patientName: patient ? `${patient.firstName} ${patient.lastName}` : null, patientId: patient?.id ?? null, specialty: referral?.specialty ?? null, referralStatus: referral?.status ?? null };
  return <Hl7Screen initial={data} />;
}
