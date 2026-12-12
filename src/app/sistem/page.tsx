import { SystemView } from "@/components/system-view";
import { getBoard } from "@/lib/referrals/queries";

export const dynamic = "force-dynamic";

export default async function SistemPage() {
  const b = await getBoard();
  return <SystemView now={b.now} clockOffsetDays={b.clockOffsetDays} />;
}
