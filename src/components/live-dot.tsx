import { cn } from "@/lib/utils";

export function LiveDot({ connected, dark }: { connected: boolean; dark?: boolean }) {
  return (
    <div className={cn("flex items-center gap-2 whitespace-nowrap text-sm", dark ? "text-white/70" : "text-muted-foreground")} title={connected ? "Conectat la actualizări în timp real" : "Reconectare…"}>
      <span className="relative flex size-2.5">
        {connected && <span className="absolute inline-flex size-full animate-ping rounded-full bg-verde opacity-50" />}
        <span className={cn("relative inline-flex size-2.5 rounded-full", connected ? (dark ? "bg-[#6FD3A0]" : "bg-verde") : "bg-galben")} />
      </span>
      <span className="max-[1499px]:sr-only">{connected ? "În direct" : "Reconectare…"}</span>
    </div>
  );
}
