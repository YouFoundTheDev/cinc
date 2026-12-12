import { ReferralsTable } from "@/components/referrals-table";
import { getBoard } from "@/lib/referrals/queries";

export const dynamic = "force-dynamic";

export default async function TrimiteriPage() {
  return <ReferralsTable initial={await getBoard()} />;
}
