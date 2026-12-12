import { notFound } from "next/navigation";
import { PatientFile } from "@/components/patient-file";
import { audit } from "@/lib/audit";
import { getSession } from "@/lib/auth/server";
import { getPatientFile } from "@/lib/referrals/queries";

export const dynamic = "force-dynamic";

export default async function PatientPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getPatientFile(id);
  if (!data) notFound();
  const s = await getSession();
  await audit({ actor: s?.n ?? "necunoscut", role: s?.r ?? "necunoscut", action: "fisa.vizualizare", subject: id, purpose: "Consultare fișă pacient (trimiteri, istoric, medicație)", data: "Date de identificare, trimiteri, medicație, afecțiuni" });
  return <PatientFile initial={data} />;
}
