import Link from "next/link";
import { Wordmark } from "./loop-mark";
import { LiveDot } from "./live-dot";
import { ClockChip } from "./clock-chip";

export function AppHeader({ connected, clockOffsetDays, now }: { connected: boolean; clockOffsetDays: number; now: string }) {
  return (
    <header className="flex h-[76px] shrink-0 items-center justify-between border-b border-border bg-hartie px-10" data-secondary-keep>
      <Link href="/" aria-label="CINC — pagina principală"><Wordmark tagline /></Link>
      <div className="flex items-center gap-5">
        <ClockChip offsetDays={clockOffsetDays} now={now} />
        <LiveDot connected={connected} />
        <div className="flex items-center gap-3 border-l border-border pl-5">
          <div className="text-right leading-tight">
            <div className="text-sm font-medium text-ink">Dr. Mihaela Dumitrescu</div>
            <div className="text-xs text-muted-foreground">medic de familie</div>
          </div>
          <div aria-hidden className="grid size-10 place-items-center rounded-full bg-ink font-heading text-sm font-bold text-white">MD</div>
        </div>
      </div>
    </header>
  );
}
