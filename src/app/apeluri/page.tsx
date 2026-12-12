import { CallsHistory } from "@/components/calls-history";
import { getBoard } from "@/lib/referrals/queries";
import { getCallHistory } from "../api/calls/history/route";

export const dynamic = "force-dynamic";

export default async function ApeluriPage() {
  const [b, calls] = await Promise.all([getBoard(), getCallHistory()]);
  return <CallsHistory initial={{ calls }} now={b.now} clockOffsetDays={b.clockOffsetDays} />;
}
