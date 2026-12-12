import { CallsHistory } from "@/components/calls-history";
import { getBoard } from "@/lib/referrals/queries";
import { getCallHistory } from "../api/calls/history/route";

export const dynamic = "force-dynamic";

export default function ApeluriPage() {
  const b = getBoard();
  return <CallsHistory initial={{ calls: getCallHistory() }} now={b.now} clockOffsetDays={b.clockOffsetDays} />;
}
