import { SystemView } from "@/components/system-view";
import { getBoard } from "@/lib/referrals/queries";

export const dynamic = "force-dynamic";

export default function SistemPage() {
  const b = getBoard();
  return <SystemView now={b.now} clockOffsetDays={b.clockOffsetDays} />;
}
