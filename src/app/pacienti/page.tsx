import { PatientsList } from "@/components/patients-list";
import { getBoard } from "@/lib/referrals/queries";
import { listPatients } from "../api/patients/route";

export const dynamic = "force-dynamic";

export default function PacientiPage() {
  const b = getBoard();
  return <PatientsList initial={{ patients: listPatients() }} now={b.now} clockOffsetDays={b.clockOffsetDays} />;
}
