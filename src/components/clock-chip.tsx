import { CalendarClock } from "lucide-react";
import { fmtDate } from "@/lib/format";

/** Arată clar când ceasul demo e mutat în viitor (altfel „Azi”). */
export function ClockChip({ offsetDays, now }: { offsetDays: number; now: string }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-1.5 text-sm" data-testid="clock-chip">
      <CalendarClock className="size-4 text-bucla" aria-hidden />
      <span className="font-medium text-ink">{fmtDate(now)}</span>
      {offsetDays !== 0 && <span className="rounded bg-ink px-1.5 py-0.5 text-xs font-semibold text-white">ziua +{offsetDays}</span>}
    </div>
  );
}
