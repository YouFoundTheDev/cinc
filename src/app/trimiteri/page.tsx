import { ReferralsTable } from "@/components/referrals-table";
import { getBoard } from "@/lib/referrals/queries";

export const dynamic = "force-dynamic";

export default function TrimiteriPage() {
  return <ReferralsTable initial={getBoard()} />;
}
