"use client";
import { useCallback, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useLiveEvents } from "@/lib/use-live";

type Closed = { patientName: string; specialty: string; days: number; key: number };

const R = 80;
const STAGES = [
  { label: "Emisă", at: 0, pos: "left-1/2 top-0 -translate-x-1/2 -translate-y-full pb-3" },
  { label: "Programată", at: 0.25, pos: "left-full top-1/2 -translate-y-1/2 pl-5" },
  { label: "Efectuată", at: 0.5, pos: "left-1/2 top-full -translate-x-1/2 pt-3" },
  { label: "Scrisoare primită", at: 0.75, pos: "right-full top-1/2 -translate-y-1/2 pr-5 text-right" },
];
const DRAW = 2.1; // secunde

/** Momentul principal al demo-ului: bucla se închide. Apare global, pe orice pagină, la „circuit.closed”. */
export function CircuitClosedOverlay() {
  const [closed, setClosed] = useState<Closed | null>(null);
  useLiveEvents(useCallback((e) => {
    if (e.kind !== "circuit.closed") return;
    setClosed({ patientName: String(e.data?.patientName ?? ""), specialty: String(e.data?.specialty ?? ""), days: Number(e.data?.days ?? 0), key: Date.now() });
    setTimeout(() => setClosed((c) => (c && Date.now() - c.key >= 4200 ? null : c)), 4400);
  }, []));

  return (
    <AnimatePresence>
      {closed && (
        <motion.div
          key={closed.key} role="status" aria-live="polite" data-testid="circuit-closed"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.6 } }}
          onClick={() => setClosed(null)}
          className="fixed inset-0 z-[70] grid cursor-pointer place-items-center bg-[#071A20]/94 backdrop-blur-sm"
        >
          <div className="flex flex-col items-center">
            <div className="relative size-[400px]">
              <svg viewBox="0 0 200 200" className="size-full overflow-visible" aria-hidden>
                <circle cx="100" cy="100" r={R} fill="none" stroke="white" strokeOpacity="0.10" strokeWidth="5" />
                {/* arcul se desenează de la „Emisă”, în sens orar, și se întoarce la punctul de plecare */}
                <motion.circle
                  cx="100" cy="100" r={R} fill="none" stroke="#5FD0C4" strokeWidth="6" strokeLinecap="round" transform="rotate(-90 100 100)"
                  initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: DRAW, ease: [0.45, 0.05, 0.25, 1] }}
                />
                {STAGES.map((s) => {
                  const a = -Math.PI / 2 + s.at * 2 * Math.PI;
                  return (
                    <motion.circle
                      key={s.label} cx={100 + R * Math.cos(a)} cy={100 + R * Math.sin(a)} r="7" fill="#071A20" stroke="#8FE5DB" strokeWidth="3"
                      initial={{ scale: 0 }} animate={{ scale: [0, 1.5, 1] }} transition={{ delay: s.at * DRAW * 0.92, duration: 0.5 }}
                    />
                  );
                })}
                {/* închiderea: pulsul din punctul de plecare + bifa */}
                <motion.circle cx="100" cy="20" r="9" fill="none" stroke="#5FD0C4" strokeWidth="2" initial={{ scale: 0.5, opacity: 0.9 }} animate={{ scale: 5, opacity: 0 }} transition={{ delay: DRAW, duration: 1.1, ease: "easeOut" }} style={{ transformOrigin: "100px 20px" }} />
                <motion.circle cx="100" cy="100" r={R} fill="none" stroke="#5FD0C4" strokeWidth="2" initial={{ scale: 1, opacity: 0 }} animate={{ scale: 1.22, opacity: [0, 0.55, 0] }} transition={{ delay: DRAW, duration: 1.2, ease: "easeOut" }} style={{ transformOrigin: "100px 100px" }} />
                <motion.path d="M72 102 L92 122 L130 80" fill="none" stroke="#9FE0BC" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 1 }} transition={{ delay: DRAW + 0.15, duration: 0.55, ease: "easeOut" }} />
              </svg>
              {STAGES.map((s) => (
                <motion.span key={s.label} className={`absolute whitespace-nowrap text-[1.05rem] font-medium text-white/85 ${s.pos}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: s.at * DRAW * 0.92 + 0.15 }}>{s.label}</motion.span>
              ))}
            </div>
            <motion.div className="mt-12 text-center" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: DRAW + 0.5, duration: 0.6 }}>
              <h2 className="font-heading text-[3.4rem] font-extrabold leading-none text-white">Circuit închis</h2>
              <p className="mt-3 text-xl text-white/80">{closed.patientName} · {closed.specialty} · de la bilet la scrisoare în {closed.days} {closed.days === 1 ? "zi" : "zile"}</p>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
