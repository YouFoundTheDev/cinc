import { CalendarClock } from "lucide-react";
import { cn } from "@/lib/utils";
import { fmtDate } from "@/lib/format";

/** Arată clar când ceasul demo e mutat în viitor (altfel doar data). */
export function ClockChip({ offsetDays, now, dark }: { offsetDays: number; now: string; dark?: boolean }) {
  return (
    <div className={cn("flex items-center gap-2 whitespace-nowrap rounded-lg border px-3 py-1.5 text-sm", dark ? "border-white/15 bg-white/[0.06]" : "border-border bg-background")} data-testid="clock-chip">
      <CalendarClock className={cn("size-4", dark ? "text-[#5FD0C4]" : "text-bucla")} aria-hidden />
      <span className={cn("font-medium", dark ? "text-white" : "text-ink")}>{fmtDate(now)}</span>
      {offsetDays !== 0 && <span className={cn("rounded px-1.5 py-0.5 text-xs font-semibold", dark ? "bg-[#5FD0C4] text-ink" : "bg-ink text-white")}>ziua +{offsetDays}</span>}
    </div>
  );
}
