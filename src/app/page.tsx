import { Dashboard } from "@/components/dashboard";
import { getBoard } from "@/lib/referrals/queries";

export const dynamic = "force-dynamic";

export default async function Home() {
  return <Dashboard initial={await getBoard()} />;
}
