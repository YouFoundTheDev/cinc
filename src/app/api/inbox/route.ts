import { NextResponse } from "next/server";
import { getInbox } from "@/lib/inbox";

export const dynamic = "force-dynamic";

export async function GET() {
  const items = await getInbox();
  return NextResponse.json({ items, count: items.length, urgent: items.filter((i) => i.urgent).length }, { headers: { "Cache-Control": "no-store" } });
}
