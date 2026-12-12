import { ReportView } from "@/components/report-view";
import { getBoard } from "@/lib/referrals/queries";
import { buildReport } from "@/lib/report";

export const dynamic = "force-dynamic";

export default function RaportPage() {
  const b = getBoard();
  return <ReportView initial={buildReport()} now={b.now} clockOffsetDays={b.clockOffsetDays} />;
}
