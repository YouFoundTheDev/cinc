import { ReportView } from "@/components/report-view";
import { getBoard } from "@/lib/referrals/queries";
import { buildReport } from "@/lib/report";

export const dynamic = "force-dynamic";

export default async function RaportPage() {
  const [b, report] = await Promise.all([getBoard(), buildReport()]);
  return <ReportView initial={report} now={b.now} clockOffsetDays={b.clockOffsetDays} />;
}
