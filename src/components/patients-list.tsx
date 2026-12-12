"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLiveData } from "@/lib/use-live";
import { fmtDayMonth } from "@/lib/format";
import type { PatientRow } from "@/app/api/patients/route";
import { NewReferralDialog } from "./new-referral-dialog";
import { PageShell } from "./page-shell";
import { StageRing } from "./stage-ring";

type Data = { patients: PatientRow[] };
const LEVEL_LABEL = { rosu: "Necesită acțiune", galben: "De urmărit", verde: "Circuit închis", none: "Fără alertă" } as const;
const LEVEL_TONE = { rosu: "bg-rosu text-white", galben: "bg-galben-soft text-galben ring-1 ring-galben/25", verde: "bg-verde-soft text-verde", none: "bg-secondary text-muted-foreground" } as const;

export function PatientsList({ initial, now, clockOffsetDays }: { initial: Data; now: string; clockOffsetDays: number }) {
  const { data, connected } = useLiveData<Data>("/api/patients", initial, { filter: (e) => e.kind === "referral.changed" || e.kind === "alert.raised" || e.kind === "demo.reset" || e.kind === "clock.changed" });
  const [q, setQ] = useState("");
  const [only, setOnly] = useState<string | null>(null);
  const [newFor, setNewFor] = useState<string | undefined>();
  const [open, setOpen] = useState(false);
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return data.patients.filter((p) => (!only || p.level === only) && (!t || `${p.name} ${p.city} ${p.conditions.join(" ")}`.toLowerCase().includes(t)));
  }, [data.patients, q, only]);

  return (
    <PageShell title="Pacienți" now={now} clockOffsetDays={clockOffsetDays} connected={connected}
      subtitle={`${data.patients.length} pacienți (sintetici) · fișa se deschide cu motivul înregistrat în jurnalul de audit`}
      actions={<button type="button" onClick={() => { setNewFor(undefined); setOpen(true); }} data-testid="new-referral" className="inline-flex items-center gap-2 rounded-xl bg-[#5FD0C4] px-5 py-3 font-semibold text-ink hover:bg-[#7ADBD0]"><Plus className="size-5" aria-hidden />Trimitere nouă</button>}>
      <div className="mb-4 flex flex-wrap items-center gap-2.5">
        <label className="flex min-w-[340px] items-center gap-2 rounded-xl border border-border bg-hartie px-3 focus-within:ring-2 focus-within:ring-ring">
          <Search className="size-4 text-muted-foreground" aria-hidden /><span className="sr-only">Caută pacient</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Caută după nume, oraș sau afecțiune…" data-testid="pat-search" className="w-full bg-transparent py-2 outline-none" />
        </label>
        {(["rosu", "galben", "verde"] as const).map((l) => (
          <button key={l} type="button" aria-pressed={only === l} onClick={() => setOnly(only === l ? null : l)} className={cn("rounded-full border px-3 py-1.5 text-sm font-medium", only === l ? "border-ink bg-ink text-white" : "border-border bg-hartie text-ink/75 hover:bg-secondary")}>{LEVEL_LABEL[l]}</button>
        ))}
      </div>
      <ul className="grid grid-cols-3 gap-4" data-testid="pat-list">
        {rows.map((p) => (
          <li key={p.id} data-testid="pat-row" data-patient={p.id}>
            <div className="group relative rounded-2xl border border-border bg-hartie p-4 transition-shadow hover:shadow-md">
              <div className="flex items-center gap-4">
                <StageRing name={p.name} status={p.openReferrals ? "programata" : "scrisoare_primita"} level={p.level} size={52} />
                <div className="min-w-0 flex-1">
                  <Link href={`/pacient/${p.id}`} className="block truncate font-heading text-[1.15rem] font-semibold text-ink after:absolute after:inset-0 after:content-['']">{p.name}</Link>
                  <div className="text-sm text-muted-foreground">{p.age} ani · {p.sex === "F" ? "femeie" : "bărbat"} · {p.city}</div>
                </div>
                <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold", LEVEL_TONE[p.level])}>{LEVEL_LABEL[p.level]}</span>
              </div>
              <div className="mt-3 flex items-end justify-between gap-3 text-sm">
                <div className="min-w-0 text-muted-foreground">
                  {p.conditions.length ? p.conditions.join(" · ") : "Fără afecțiuni cronice"}
                  <div className="mt-0.5 text-ink/75">{p.openReferrals ? `${p.openReferrals} ${p.openReferrals === 1 ? "trimitere în curs" : "trimiteri în curs"}` : "Nicio trimitere în curs"}{p.lastUpdate ? ` · actualizat ${fmtDayMonth(p.lastUpdate)}` : ""}</div>
                </div>
                <button type="button" onClick={() => { setNewFor(p.id); setOpen(true); }} className="relative z-10 shrink-0 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-semibold text-ink opacity-0 transition-opacity hover:bg-secondary focus-visible:opacity-100 group-hover:opacity-100">+ Trimitere</button>
              </div>
            </div>
          </li>
        ))}
      </ul>
      {rows.length === 0 && <p className="py-16 text-center text-muted-foreground">Niciun pacient găsit.</p>}
      <NewReferralDialog open={open} onClose={() => setOpen(false)} defaultPatientId={newFor} />
    </PageShell>
  );
}
