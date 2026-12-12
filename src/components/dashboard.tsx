"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { CalendarX2, ChevronDown, ChevronRight, CircleCheck, FileCode2, Hourglass, Lock, Search, Siren } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLiveData } from "@/lib/use-live";
import type { BoardData, BoardItem } from "@/lib/referrals/queries";
import { AppHeader } from "./app-header";
import { CountUp, LiveLoop } from "./live-loop";
import { LoopMark } from "./loop-mark";
import { ReferralCard } from "./referral-card";
import { STAGES } from "./stages";

type Filter = "rosu" | "galben" | "verde" | null;

const SUMMARY = [
  { level: "rosu" as const, label: "Necesită acțiune", sub: "urgente neprogramate", icon: Siren, on: "border-[#FF6B5E]/55 bg-[#FF6B5E]/14 text-[#FF9A90]", glow: "shadow-[0_0_34px_-6px_rgba(255,107,94,0.55)]" },
  { level: "galben" as const, label: "De urmărit", sub: "expiră curând · fără scrisoare · în urmărire", icon: Hourglass, on: "border-[#F5C451]/45 bg-[#F5C451]/12 text-[#F7D67A]", glow: "" },
  { level: "verde" as const, label: "Circuit închis", sub: "scrisoarea a ajuns la cabinet", icon: CircleCheck, on: "border-[#6FD3A0]/45 bg-[#6FD3A0]/12 text-[#8EE3B8]", glow: "" },
];

export function Dashboard({ initial }: { initial: BoardData }) {
  const [filter, setFilter] = useState<Filter>(null);
  const [query, setQuery] = useState("");
  const [outOpen, setOutOpen] = useState(true); // banda „Ieșite din circuit” se închide singură pe ecrane scunde (laptop 13")
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { if (window.innerHeight < 900) setOutOpen(false); }, []);
  const [intro, setIntro] = useState(true); // animația de intrare a cardurilor doar la prima încărcare
  useEffect(() => { const t = setTimeout(() => setIntro(false), 1600); return () => clearTimeout(t); }, []);
  const [flash, setFlash] = useState<Record<string, number>>({});
  const flashTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const { data, connected } = useLiveData<BoardData>("/api/board", initial, {
    onEvent: (e) => {
      if ((e.kind !== "referral.changed" && e.kind !== "alert.raised") || !e.referralId) return;
      const id = e.referralId;
      setFlash((f) => ({ ...f, [id]: Date.now() }));
      clearTimeout(flashTimers.current[id]);
      flashTimers.current[id] = setTimeout(() => setFlash((f) => { const n = { ...f }; delete n[id]; return n; }), 2600);
    },
  });

  const q = query.trim().toLowerCase();
  const visible = (i: BoardItem) => (!filter || i.alert.level === filter) && (!q || `${i.patientName} ${i.specialty} ${i.reason}`.toLowerCase().includes(q));
  const byStage = (key: string) => data.items.filter((i) => i.status === key && visible(i));
  const out = data.items.filter((i) => (i.status === "expirata" || i.status === "blocata") && !filter && (!q || `${i.patientName} ${i.specialty}`.toLowerCase().includes(q)));

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      <div className="masthead shrink-0">
        <AppHeader tone="dark" connected={connected} clockOffsetDays={data.clockOffsetDays} now={data.now} />
        <section className="grid grid-cols-[450px_1fr] items-center gap-5 px-5 pb-4 pt-0 min-[1600px]:grid-cols-[560px_1fr] min-[1600px]:gap-6 min-[1600px]:px-10 min-[1600px]:pb-6 min-[1600px]:pt-1" aria-label="Rezumat priorități">
          <div className="[zoom:0.8] min-[1600px]:[zoom:1]"><LiveLoop items={data.items} /></div>
          <div className="min-w-0">
            <div className="summary-grid grid grid-cols-3 gap-3 min-[1600px]:gap-4">
              {SUMMARY.map((s) => {
                const Icon = s.icon;
                const n = data.counts[s.level];
                const active = filter === s.level;
                return (
                  <button
                    key={s.level}
                    type="button"
                    onClick={() => setFilter(active ? null : s.level)}
                    aria-pressed={active}
                    data-testid={`summary-${s.level}`}
                    className={cn(
                      "group/t relative overflow-hidden rounded-2xl border px-4 py-3 text-left backdrop-blur min-[1600px]:px-5 min-[1600px]:py-4 transition-all",
                      n === 0 && !active ? "border-white/10 bg-white/[0.05] text-white/55" : cn(s.on, n > 0 && s.glow),
                      active && "ring-2 ring-white ring-offset-2 ring-offset-[#0C2229]",
                      filter && !active && "opacity-50",
                    )}
                  >
                    <div className="flex items-center gap-2 text-[0.95rem] font-semibold"><Icon className="size-5" aria-hidden />{s.label}</div>
                    <div className="mt-0.5 font-heading text-[2.6rem] font-extrabold min-[1600px]:mt-1 min-[1600px]:text-[3.4rem] leading-none tabular-nums text-white" data-testid={`count-${s.level}`}><CountUp value={n} /></div>
                    <div className="mt-1 text-[0.8rem] text-white/60 max-[1599px]:hidden" data-secondary>{s.sub}</div>
                  </button>
                );
              })}
            </div>
            <label className="mt-3 flex min-[1600px]:mt-4 items-center gap-2.5 rounded-xl border border-white/12 bg-white/[0.06] px-4 text-white focus-within:ring-2 focus-within:ring-[#5FD0C4]" data-secondary>
              <Search className="size-5 shrink-0 text-white/55" aria-hidden />
              <span className="sr-only">Caută pacient sau specialitate</span>
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Caută pacient sau specialitate…" data-testid="board-search" className="w-full bg-transparent py-2 text-base outline-none min-[1600px]:py-2.5 placeholder:text-white/45" />
            </label>
          </div>
        </section>
      </div>

      <AnimatePresence initial={false}>
        {data.pendingLetters.map((l) => (
          <motion.div key={l.id} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="shrink-0 overflow-hidden px-10 pt-4">
            <Link href={`/hl7/${l.id}`} data-testid="pending-letter" className="flex items-center justify-between gap-4 rounded-xl bg-[#12414A] px-5 py-3 text-white shadow-lg ring-1 ring-[#5FD0C4]/40 transition-colors hover:bg-[#164A55]">
              <span className="flex items-center gap-3"><FileCode2 className="size-6 text-[#5FD0C4]" aria-hidden /><span><b className="font-semibold">Scrisoare medicală nouă</b> · {l.patientName} · {l.specialty}<span className="ml-2 text-white/60">({l.type}) așteaptă validarea dvs.</span></span></span>
              <span className="rounded-lg bg-[#5FD0C4] px-3.5 py-1.5 text-sm font-semibold text-ink">Vezi mesajul HL7</span>
            </Link>
          </motion.div>
        ))}
      </AnimatePresence>

      <LayoutGroup id="board">
        <main className="grid min-h-0 flex-1 grid-cols-4 gap-5 px-5 pb-3 pt-4 min-[1600px]:gap-6 min-[1600px]:px-10 min-[1600px]:pt-5">
          {STAGES.map((st, ci) => {
            const items = byStage(st.key);
            const closed = st.key === "scrisoare_primita";
            const Icon = st.icon;
            return (
              <section key={st.key} aria-label={st.label} data-testid={`col-${st.key}`} className={cn("relative flex min-h-0 flex-col rounded-3xl border p-2.5 min-[1600px]:p-3", closed ? "border-verde/30 bg-gradient-to-b from-verde-soft/70 to-verde-soft/25" : "border-border bg-secondary/55")}>
                {ci > 0 && <span aria-hidden className="absolute -left-[20px] top-[30px] min-[1600px]:-left-[22px] z-10 grid size-[20px] place-items-center rounded-full bg-ink text-white"><ChevronRight className="size-3.5" /></span>}
                <header className="mb-2 flex items-center gap-2.5 px-1 min-[1600px]:mb-3 min-[1600px]:gap-3">
                  <LoopMark progress={st.progress} size={32} track className={closed ? "text-verde" : "text-bucla"} />
                  <div className="min-w-0 flex-1 leading-tight">
                    <h2 className="flex items-center gap-1.5 text-[1.05rem] font-bold text-ink min-[1600px]:text-[1.12rem]"><Icon className="size-4" aria-hidden />{st.label}</h2>
                    <p className="truncate text-[0.8125rem] text-muted-foreground" data-secondary>{st.hint}</p>
                  </div>
                  <span className="rounded-full bg-ink px-2.5 py-0.5 font-heading text-sm font-bold tabular-nums text-white" data-testid={`colcount-${st.key}`}>{items.length}</span>
                </header>
                <motion.div layoutScroll className="-mx-1 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-1 pb-1">
                  {items.map((i, k) => <ReferralCard key={i.id} item={i} index={k} intro={intro} flash={!!flash[i.id]} />)}
                  {items.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">Nicio trimitere în această stare.</p>}
                </motion.div>
              </section>
            );
          })}
        </main>

        {out.length > 0 && (
          <section className="shrink-0 border-t border-border bg-hartie/70 px-5 py-2 min-[1600px]:px-10 min-[1600px]:py-2.5" aria-label="Ieșite din circuit" data-secondary>
            <button type="button" onClick={() => setOutOpen((o) => !o)} aria-expanded={outOpen} data-testid="out-toggle" className="flex w-full items-center gap-2 text-sm font-semibold text-grafit">
              <CalendarX2 className="size-4" aria-hidden /><Lock className="size-4" aria-hidden />Ieșite din circuit fără scrisoare · {out.length}
              <ChevronDown className={cn("ml-auto size-4 transition-transform", outOpen && "rotate-180")} aria-hidden /><span className="sr-only">{outOpen ? "Ascunde" : "Arată"}</span>
            </button>
            {outOpen && (
              <div className="mt-1.5 grid auto-cols-[minmax(340px,1fr)] grid-flow-col gap-3 overflow-x-auto pb-1">
                {out.map((i) => <ReferralCard key={i.id} item={i} compact />)}
              </div>
            )}
          </section>
        )}
      </LayoutGroup>
    </div>
  );
}
