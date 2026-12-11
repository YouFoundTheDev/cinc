import { notFound } from "next/navigation";
import { PatientFile } from "@/components/patient-file";
import { getPatientFile } from "@/lib/referrals/queries";

export const dynamic = "force-dynamic";

export default async function PatientPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = getPatientFile(id);
  if (!data) notFound();
  return <PatientFile initial={data} />;
}
