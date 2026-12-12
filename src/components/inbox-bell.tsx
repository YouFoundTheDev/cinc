"use client";
import Link from "next/link";
import { Bell } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLiveData } from "@/lib/use-live";

type Data = { count: number; urgent: number };

/** Clopoțel în header: câte predări de la agentul AI / scrisori așteaptă medicul. */
export function InboxBell({ dark }: { dark?: boolean }) {
  const { data } = useLiveData<Data>("/api/inbox", { count: 0, urgent: 0 }, { filter: (e) => ["referral.changed", "event.added", "inbox.changed", "hl7.received", "hl7.updated", "demo.reset", "circuit.closed"].includes(e.kind) });
  return (
    <Link href="/inbox" aria-label={`Inbox: ${data.count} elemente`} data-testid="inbox-bell" className={cn("relative rounded-lg p-2.5 transition-colors", dark ? "text-white/75 hover:bg-white/10 hover:text-white" : "text-ink/70 hover:bg-secondary hover:text-ink")}>
      <Bell className="size-5" aria-hidden />
      {data.count > 0 && (
        <span data-testid="inbox-count" className={cn("absolute -right-0.5 -top-0.5 grid min-w-[19px] place-items-center rounded-full px-1 text-[0.7rem] font-bold leading-[19px] text-white", data.urgent > 0 ? "bg-rosu" : "bg-galben text-[#3D2A00]")}>{data.count}</span>
      )}
    </Link>
  );
}
