import { cn } from "@/lib/utils";
import type { BoardItem } from "@/lib/referrals/queries";

const PROGRESS: Record<BoardItem["status"], number> = { emisa: 0.25, programata: 0.5, efectuata: 0.75, scrisoare_primita: 1, expirata: 1, blocata: 1 };
const COLOR: Record<string, string> = { rosu: "var(--rosu)", galben: "#C98A06", verde: "var(--verde)", none: "var(--bucla)" };

/** Avatar-inel: inițialele pacientului, înconjurate de un arc care arată cât din circuit s-a parcurs. */
export function StageRing({ name, status, level, size = 48, className }: { name: string; status: BoardItem["status"]; level: string; size?: number; className?: string }) {
  const initials = name.split(" ").map((p) => p[0]).slice(0, 2).join("");
  const r = 20, c = 2 * Math.PI * r;
  const out = status === "expirata" || status === "blocata";
  const p = PROGRESS[status];
  const color = out ? "var(--grafit)" : COLOR[level] ?? COLOR.none;
  return (
    <div className={cn("relative shrink-0", className)} style={{ width: size, height: size }} aria-hidden>
      <svg viewBox="0 0 48 48" className="absolute inset-0 -rotate-90">
        <circle cx="24" cy="24" r={r} fill="none" stroke="currentColor" strokeOpacity="0.13" strokeWidth="3.2" strokeDasharray={out ? "2 3" : undefined} />
        {!out && <circle cx="24" cy="24" r={r} fill="none" stroke={color} strokeWidth="3.2" strokeLinecap="round" strokeDasharray={`${c * p} ${c}`} />}
      </svg>
      <div className="absolute inset-[7px] grid place-items-center rounded-full font-heading text-[0.85rem] font-bold" style={{ background: `color-mix(in srgb, ${color} 12%, white)`, color }}>{initials}</div>
    </div>
  );
}
