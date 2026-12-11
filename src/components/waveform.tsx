import { cn } from "@/lib/utils";

export type Speaker = "agent" | "pacient" | "idle" | "ringing";

/** Formă de undă vie: amplitudinea și culoarea depind de cine vorbește. */
export function Waveform({ speaker, bars = 56, className }: { speaker: Speaker; bars?: number; className?: string }) {
  const hi = speaker === "agent" ? 1 : speaker === "pacient" ? 0.85 : speaker === "idle" ? 0.22 : 0.1;
  return (
    <div
      className={cn("flex h-24 items-center justify-center gap-[3px]", className)}
      aria-hidden
      data-testid="waveform"
      data-speaker={speaker}
    >
      {Array.from({ length: bars }, (_, i) => {
        // profil „natural”: mai înalt la mijloc, variație pseudo-aleatoare stabilă
        const env = 0.35 + 0.65 * Math.sin((i / (bars - 1)) * Math.PI);
        const jitter = 0.55 + 0.45 * Math.abs(Math.sin(i * 12.9898));
        return (
          <span
            key={i}
            className={cn("unda-bara block w-[4px] rounded-full", speaker === "pacient" ? "bg-albastru-soft" : speaker === "ringing" ? "bg-white/30" : "bg-[#5FD0C4]")}
            style={{
              height: "100%",
              ["--lo" as string]: 0.08,
              ["--hi" as string]: Math.max(0.1, hi * env * jitter),
              ["--dur" as string]: `${520 + ((i * 97) % 480)}ms`,
              ["--del" as string]: `${(i * 53) % 420}ms`,
              opacity: speaker === "ringing" ? 0.6 : 1,
            }}
          />
        );
      })}
    </div>
  );
}
