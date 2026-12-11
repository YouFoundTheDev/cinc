"use client";
import { useEffect, useRef, useState } from "react";
import { animate, motion, useMotionValue, useSpring, useTransform } from "motion/react";
import type { BoardItem } from "@/lib/referrals/queries";

const R = 78;
const STAGE_INDEX: Record<string, number> = { emisa: 0, programata: 1, efectuata: 2, scrisoare_primita: 3 };
const STAGES = [
  { label: "Emisă", key: "emisa", pos: "right-[-8px] top-[14px] items-start text-left" },
  { label: "Programată", key: "programata", pos: "right-[-8px] bottom-[14px] items-start text-left" },
  { label: "Efectuată", key: "efectuata", pos: "left-[-8px] bottom-[14px] items-end text-right" },
  { label: "Scrisoare primită", key: "scrisoare_primita", pos: "left-[-8px] top-[14px] items-end text-right" },
];
const DOT: Record<string, string> = { rosu: "#FF6B5E", galben: "#F5C451", verde: "#6FD3A0", none: "rgba(255,255,255,0.72)" };

/** Contor care „urcă” la schimbare; la prima randare arată direct valoarea. */
export function CountUp({ value, className }: { value: number; className?: string }) {
  const [shown, setShown] = useState(value);
  const prev = useRef(value);
  useEffect(() => {
    if (prev.current === value) return;
    const c = animate(prev.current, value, { duration: 0.7, ease: "easeOut", onUpdate: (v) => setShown(Math.round(v)) });
    prev.current = value;
    return () => c.stop();
  }, [value]);
  return <span className={className}>{shown}</span>;
}

/** Un punct pe arc: unghiul e animat cu un arc de resort, deci punctul „curge” pe cerc, nu în linie dreaptă. */
function Dot({ id, level, deg }: { id: string; level: string; deg: number }) {
  const target = useMotionValue(deg);
  const angle = useSpring(target, { stiffness: 70, damping: 16, mass: 1 });
  const cx = useTransform(angle, (v) => 100 + R * Math.sin((v * Math.PI) / 180));
  const cy = useTransform(angle, (v) => 100 - R * Math.cos((v * Math.PI) / 180));
  useEffect(() => { target.set(deg); }, [deg, target]);
  const c = DOT[level];
  return (
    <g>
      {level === "rosu" && <motion.circle cx={cx} cy={cy} r="8.5" fill={c} opacity="0.5" filter="url(#blur)" className="animate-pulso-punct" />}
      <motion.circle cx={cx} cy={cy} r={level === "rosu" ? 5.2 : 4.3} fill={c} stroke="#0C2229" strokeWidth="1.4" data-testid={`dot-${id}`} data-level={level} />
    </g>
  );
}

/**
 * Bucla vie: fiecare trimitere e un punct pe cerc. Cercul are patru sferturi (emisă → programată → efectuată →
 * scrisoare primită); punctele se rotesc pe arc spre următoarea etapă când se schimbă starea.
 */
export function LiveLoop({ items }: { items: BoardItem[] }) {
  const active = items.filter((i) => i.status in STAGE_INDEX);
  const byStage = [0, 1, 2, 3].map((s) => active.filter((i) => STAGE_INDEX[i.status] === s));
  const open = active.filter((i) => i.status !== "scrisoare_primita").length;
  const closed = byStage[3].length;

  return (
    <div className="relative mx-auto h-[236px] w-[560px] shrink-0" data-testid="live-loop" aria-label="Bucla trimiterilor" role="img">
      <svg viewBox="0 0 200 200" className="absolute left-1/2 top-1/2 size-[232px] -translate-x-1/2 -translate-y-1/2 overflow-visible">
        <defs>
          <radialGradient id="glow" cx="50%" cy="50%" r="50%"><stop offset="55%" stopColor="#5FD0C4" stopOpacity="0" /><stop offset="100%" stopColor="#5FD0C4" stopOpacity="0.16" /></radialGradient>
          <filter id="blur"><feGaussianBlur stdDeviation="2.2" /></filter>
        </defs>
        <circle cx="100" cy="100" r="98" fill="url(#glow)" />
        {[0, 1, 2, 3].map((q) => {
          const a0 = (q * 90 + 3 - 90) * (Math.PI / 180), a1 = ((q + 1) * 90 - 3 - 90) * (Math.PI / 180);
          const p = (a: number) => `${100 + R * Math.cos(a)} ${100 + R * Math.sin(a)}`;
          return <path key={q} d={`M ${p(a0)} A ${R} ${R} 0 0 1 ${p(a1)}`} fill="none" stroke={q === 3 ? "#5FD0C4" : "white"} strokeOpacity={q === 3 ? 0.35 : 0.14} strokeWidth="10" strokeLinecap="round" />;
        })}
        {/* puncte pe arc */}
        {byStage.flatMap((list, s) =>
          list.map((it, i) => <Dot key={it.id} id={it.id} level={it.alert.level} deg={s * 90 + 9 + ((i + 0.5) * 72) / Math.max(list.length, 1)} />),
        )}
      </svg>
      <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-center text-white">
        <div className="font-heading text-[2.6rem] font-extrabold leading-none tabular-nums"><CountUp value={open} /></div>
        <div className="mt-1 text-[0.8rem] text-white/65">în circuit</div>
        <div className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[#5FD0C4]/18 px-2 py-0.5 text-[0.72rem] font-semibold text-[#8FE5DB]"><CountUp value={closed} /> închise</div>
      </div>
      {STAGES.map((s, k) => (
        <div key={s.key} className={`absolute flex w-[150px] flex-col text-white/85 ${s.pos}`}>
          <span className="text-[0.95rem] font-semibold leading-tight">{s.label}</span>
          <span className="font-heading text-[1.5rem] font-bold leading-none tabular-nums text-white"><CountUp value={byStage[k].length} /></span>
        </div>
      ))}
    </div>
  );
}
