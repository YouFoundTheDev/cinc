"use client";
import { useRef, useState } from "react";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import Link from "next/link";
import { Search, CircleCheck, FileCode2, Hourglass, Siren, CalendarX2, Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLiveData } from "@/lib/use-live";
import type { BoardData, BoardItem } from "@/lib/referrals/queries";
import { AppHeader } from "./app-header";
import { LoopMark } from "./loop-mark";
import { ReferralCard } from "./referral-card";
import { STAGES } from "./stages";

type Filter = "rosu" | "galben" | "verde" | null;

const SUMMARY = [
  { level: "rosu" as const, label: "Necesită acțiune", sub: "urgente neprogramate", icon: Siren, tone: "border-rosu/50 bg-rosu-soft text-rosu" },
  { level: "galben" as const, label: "De urmărit", sub: "expiră curând · fără scrisoare · în urmărire", icon: Hourglass, tone: "border-galben/40 bg-galben-soft text-galben" },
  { level: "verde" as const, label: "Circuit închis", sub: "scrisoarea a ajuns la cabinet", icon: CircleCheck, tone: "border-verde/40 bg-verde-soft text-verde" },
];

export function Dashboard({ initial }: { initial: BoardData }) {
  const [filter, setFilter] = useState<Filter>(null);
  const [query, setQuery] = useState("");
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
      <AppHeader connected={connected} clockOffsetDays={data.clockOffsetDays} now={data.now} />

      <AnimatePresence initial={false}>
        {data.pendingLetters.map((l) => (
          <motion.div key={l.id} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="shrink-0 overflow-hidden px-10 pt-4">
            <Link href={`/hl7/${l.id}`} data-testid="pending-letter" className="flex items-center justify-between gap-4 rounded-xl bg-ink px-5 py-3 text-white shadow-md transition-colors hover:bg-ink/92">
              <span className="flex items-center gap-3"><FileCode2 className="size-6 text-[#5FD0C4]" aria-hidden /><span><b className="font-semibold">Scrisoare medicală nouă</b> · {l.patientName} · {l.specialty}<span className="ml-2 text-white/60">({l.type}) așteaptă validarea dvs.</span></span></span>
              <span className="rounded-lg bg-[#5FD0C4] px-3.5 py-1.5 text-sm font-semibold text-ink">Vezi mesajul HL7</span>
            </Link>
          </motion.div>
        ))}
      </AnimatePresence>

      <section className="summary-grid grid shrink-0 grid-cols-[1fr_1fr_1fr_260px] gap-5 px-10 pt-5" aria-label="Rezumat priorități" data-secondary-keep>
        {SUMMARY.map((s) => {
          const Icon = s.icon;
          const active = filter === s.level;
          return (
            <button
              key={s.level}
              type="button"
              onClick={() => setFilter(active ? null : s.level)}
              aria-pressed={active}
              data-testid={`summary-${s.level}`}
              className={cn(
                "flex items-center gap-4 rounded-xl border px-5 py-3 text-left transition-all",
                data.counts[s.level] === 0 && !active ? "border-border bg-hartie text-muted-foreground" : s.tone,
                active ? "ring-2 ring-ink ring-offset-2 ring-offset-background" : "hover:brightness-[0.98]",
                filter && !active && "opacity-55",
              )}
            >
              <Icon className="size-9 shrink-0" aria-hidden />
              <div className="font-heading text-[2.6rem] font-bold leading-none tabular-nums" data-testid={`count-${s.level}`}>{data.counts[s.level]}</div>
              <div className="leading-tight">
                <div className="text-base font-semibold">{s.label}</div>
                <div className="text-[0.8125rem] opacity-80" data-secondary>{s.sub}</div>
              </div>
            </button>
          );
        })}
        <label className="flex items-center gap-2.5 self-stretch rounded-xl border border-border bg-hartie px-4 focus-within:ring-2 focus-within:ring-ring" data-secondary>
          <Search className="size-5 shrink-0 text-muted-foreground" aria-hidden />
          <span className="sr-only">Caută pacient sau specialitate</span>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Caută pacient…" data-testid="board-search" className="w-full bg-transparent py-2 text-base outline-none placeholder:text-muted-foreground" />
        </label>
      </section>

      <LayoutGroup id="board">
        <main className="grid min-h-0 flex-1 grid-cols-4 gap-5 px-10 pb-3 pt-5">
          {STAGES.map((st) => {
            const items = byStage(st.key);
            const closed = st.key === "scrisoare_primita";
            const Icon = st.icon;
            return (
              <section key={st.key} aria-label={st.label} data-testid={`col-${st.key}`} className={cn("flex min-h-0 flex-col rounded-2xl border p-3", closed ? "border-verde/30 bg-verde-soft/50" : "border-border bg-secondary/50")}>
                <header className="mb-3 flex items-center gap-3 px-1">
                  <LoopMark progress={st.progress} size={30} track className={closed ? "text-verde" : "text-bucla"} />
                  <div className="min-w-0 flex-1 leading-tight">
                    <h2 className="flex items-center gap-1.5 text-[1.1rem] font-bold text-ink"><Icon className="size-4" aria-hidden />{st.label}</h2>
                    <p className="truncate text-[0.8125rem] text-muted-foreground" data-secondary>{st.hint}</p>
                  </div>
                  <span className="rounded-full bg-ink px-2.5 py-0.5 font-heading text-sm font-bold tabular-nums text-white" data-testid={`colcount-${st.key}`}>{items.length}</span>
                </header>
                <motion.div layoutScroll className="-mx-1 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-1 pb-1">
                  {items.map((i) => <ReferralCard key={i.id} item={i} flash={!!flash[i.id]} />)}
                  {items.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">Nicio trimitere în această stare.</p>}
                </motion.div>
              </section>
            );
          })}
        </main>

        {out.length > 0 && (
          <section className="shrink-0 border-t border-border bg-hartie/70 px-10 py-3" aria-label="Ieșite din circuit" data-secondary>
            <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-grafit"><CalendarX2 className="size-4" aria-hidden /><Lock className="size-4" aria-hidden />Ieșite din circuit fără scrisoare · {out.length}</div>
            <div className="grid auto-cols-[minmax(380px,1fr)] grid-flow-col gap-3 overflow-x-auto pb-1">
              {out.map((i) => <ReferralCard key={i.id} item={i} compact />)}
            </div>
          </section>
        )}
      </LayoutGroup>
    </div>
  );
}
