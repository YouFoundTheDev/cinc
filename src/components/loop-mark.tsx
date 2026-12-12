import { cn } from "@/lib/utils";

/**
 * Bucla CINC: un cerc care se închide. `progress` = 0…1 (cât din cerc este desenat).
 * La 1 cercul este complet — circuit închis.
 */
export function LoopMark({
  progress = 0.8,
  size = 32,
  strokeWidth = 3.6,
  className,
  title,
  track = false,
}: {
  progress?: number;
  size?: number;
  strokeWidth?: number;
  className?: string;
  title?: string;
  /** cerc complet estompat în spate, ca progresul să se citească */
  track?: boolean;
}) {
  const r = 14;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, progress));
  const closed = p >= 1;
  // Începem la ora 12 și desenăm în sens orar; capătul liber are un punct (locul unde bucla se va închide).
  const endAngle = -Math.PI / 2 + p * 2 * Math.PI;
  return (
    <svg
      viewBox="0 0 32 32"
      width={size}
      height={size}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      className={cn("shrink-0", className)}
    >
      {track && <circle cx="16" cy="16" r={r} fill="none" stroke="currentColor" strokeWidth={strokeWidth * 0.55} opacity={0.2} />}
      <circle
        cx="16" cy="16" r={r} fill="none" stroke="currentColor" strokeWidth={strokeWidth}
        strokeLinecap="round" strokeDasharray={`${c * p} ${c}`} transform="rotate(-90 16 16)"
      />
      {!closed && (
        <circle cx={16 + r * Math.cos(endAngle)} cy={16 + r * Math.sin(endAngle)} r={strokeWidth * 0.95} fill="currentColor" />
      )}
    </svg>
  );
}

export function Wordmark({ className, tagline = false, dark = false }: { className?: string; tagline?: boolean; dark?: boolean }) {
  return (
    <div className={cn("flex items-center gap-3", dark ? "text-[#5FD0C4]" : "text-bucla", className)}>
      <LoopMark size={42} title="CINC" />
      <div className="leading-none">
        <div className={cn("font-heading text-[1.75rem] font-extrabold tracking-[0.04em] min-[1600px]:text-[2rem]", dark ? "text-white" : "text-ink")}>CINC</div>
        {tagline && <div className={cn("mt-1.5 text-[0.9rem] max-[1599px]:hidden", dark ? "text-white/60" : "text-muted-foreground")}>Electronic nu înseamnă urmărit</div>}
      </div>
    </div>
  );
}
