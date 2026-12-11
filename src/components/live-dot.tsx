import { cn } from "@/lib/utils";

export function LiveDot({ connected }: { connected: boolean }) {
  return (
    <div className="flex items-center gap-2 text-sm text-muted-foreground" title={connected ? "Conectat la actualizări în timp real" : "Reconectare…"}>
      <span className="relative flex size-2.5">
        {connected && <span className="absolute inline-flex size-full animate-ping rounded-full bg-verde opacity-50" />}
        <span className={cn("relative inline-flex size-2.5 rounded-full", connected ? "bg-verde" : "bg-galben")} />
      </span>
      {connected ? "În direct" : "Reconectare…"}
    </div>
  );
}
