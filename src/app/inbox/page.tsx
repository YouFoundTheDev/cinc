import { InboxView } from "@/components/inbox-view";
import { getInbox } from "@/lib/inbox";
import { getBoard } from "@/lib/referrals/queries";

export const dynamic = "force-dynamic";

export default async function InboxPage() {
  const [b, items] = await Promise.all([getBoard(), getInbox()]);
  return <InboxView initial={{ items, count: items.length, urgent: items.filter((i) => i.urgent).length }} now={b.now} clockOffsetDays={b.clockOffsetDays} />;
}
