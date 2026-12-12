import { PatientsList } from "@/components/patients-list";
import { getBoard } from "@/lib/referrals/queries";
import { listPatients } from "../api/patients/route";

export const dynamic = "force-dynamic";

export default async function PacientiPage() {
  const [b, patients] = await Promise.all([getBoard(), listPatients()]);
  return <PatientsList initial={{ patients }} now={b.now} clockOffsetDays={b.clockOffsetDays} />;
}
