"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpDown, Plus, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLiveData } from "@/lib/use-live";
import { fmtDateTime, fmtDayMonth } from "@/lib/format";
import type { BoardData, BoardItem } from "@/lib/referrals/queries";
import { AlertBadge, PriorityChip } from "./alert-badge";
import { CallButton } from "./call-button";
import { NewReferralDialog } from "./new-referral-dialog";
import { PageShell } from "./page-shell";
import { STATUS_LABEL } from "./stages";

const STATUSES = ["emisa", "programata", "efectuata", "scrisoare_primita", "expirata", "blocata"] as const;
const LEVEL_RANK = { rosu: 0, galben: 1, none: 2, verde: 3 } as const;

function Chip({ on, onClick, children, testid }: { on: boolean; onClick: () => void; children: React.ReactNode; testid?: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} data-testid={testid} className={cn("rounded-full border px-3 py-1.5 text-sm font-medium transition-colors", on ? "border-ink bg-ink text-white" : "border-border bg-hartie text-ink/75 hover:bg-secondary")}>{children}</button>
  );
}

export function ReferralsTable({ initial }: { initial: BoardData }) {
  const { data, connected } = useLiveData<BoardData>("/api/board", initial);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [prio, setPrio] = useState<string | null>(null);
  const [level, setLevel] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<"urgenta" | "pacient" | "emisa" | "expira">("urgenta");
  const [open, setOpen] = useState(false);

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    const list = data.items.filter((i) => (!status || i.status === status) && (!prio || i.priority === prio) && (!level || i.alert.level === level) && (!t || `${i.patientName} ${i.specialty} ${i.reason}`.toLowerCase().includes(t)));
    const by: Record<string, (a: BoardItem, b: BoardItem) => number> = {
      urgenta: (a, b) => LEVEL_RANK[a.alert.level] - LEVEL_RANK[b.alert.level] || +new Date(a.expiresAt) - +new Date(b.expiresAt),
      pacient: (a, b) => a.patientName.localeCompare(b.patientName, "ro"),
      emisa: (a, b) => +new Date(b.issuedAt) - +new Date(a.issuedAt),
      expira: (a, b) => +new Date(a.expiresAt) - +new Date(b.expiresAt),
    };
    return [...list].sort(by[sortBy]);
  }, [data.items, q, status, prio, level, sortBy]);

  return (
    <PageShell
      title="Trimiteri" now={data.now} clockOffsetDays={data.clockOffsetDays} connected={connected}
      subtitle={`${data.items.length} trimiteri în evidență · ${data.counts.rosu} necesită acțiune · ${data.counts.galben} de urmărit`}
      actions={<button type="button" onClick={() => setOpen(true)} data-testid="new-referral" className="inline-flex items-center gap-2 rounded-xl bg-[#5FD0C4] px-5 py-3 font-semibold text-ink hover:bg-[#7ADBD0]"><Plus className="size-5" aria-hidden />Trimitere nouă</button>}
    >
      <div className="mb-4 flex flex-wrap items-center gap-2.5">
        <label className="flex min-w-[320px] items-center gap-2 rounded-xl border border-border bg-hartie px-3 focus-within:ring-2 focus-within:ring-ring">
          <Search className="size-4 text-muted-foreground" aria-hidden /><span className="sr-only">Caută</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Caută pacient, specialitate, motiv…" data-testid="ref-search" className="w-full bg-transparent py-2 outline-none" />
        </label>
        <span className="mx-1 h-6 w-px bg-border" />
        {STATUSES.map((s) => <Chip key={s} on={status === s} onClick={() => setStatus(status === s ? null : s)} testid={`f-status-${s}`}>{STATUS_LABEL[s]}</Chip>)}
        <span className="mx-1 h-6 w-px bg-border" />
        <Chip on={prio === "urgenta"} onClick={() => setPrio(prio === "urgenta" ? null : "urgenta")}>Urgente</Chip>
        <Chip on={prio === "oncologica"} onClick={() => setPrio(prio === "oncologica" ? null : "oncologica")}>Oncologice</Chip>
        <span className="mx-1 h-6 w-px bg-border" />
        <Chip on={level === "rosu"} onClick={() => setLevel(level === "rosu" ? null : "rosu")} testid="f-level-rosu">Roșu</Chip>
        <Chip on={level === "galben"} onClick={() => setLevel(level === "galben" ? null : "galben")}>Galben</Chip>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-hartie">
        <table className="w-full text-left text-[0.92rem]" data-testid="ref-table">
          <thead className="bg-secondary/60 text-sm text-muted-foreground">
            <tr>
              {([["pacient", "Pacient"], [null, "Specialitate"], [null, "Stare"], ["urgenta", "Alertă"], ["emisa", "Emisă"], ["expira", "Expiră"], [null, "Programare"], [null, ""]] as const).map(([k, l], i) => (
                <th key={i} className="px-4 py-3 font-medium">
                  {k ? <button type="button" onClick={() => setSortBy(k)} className={cn("inline-flex items-center gap-1 hover:text-ink", sortBy === k && "text-ink")}>{l}<ArrowUpDown className="size-3.5" aria-hidden /></button> : l}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((i) => (
              <tr key={i.id} className="border-t border-border align-middle hover:bg-secondary/30" data-testid="ref-row" data-ref={i.id} data-level={i.alert.level}>
                <td className="px-4 py-3"><Link href={`/pacient/${i.patientId}`} className="font-heading text-[1.02rem] font-semibold text-ink hover:underline">{i.patientName}</Link><div className="text-sm text-muted-foreground">{i.age} ani</div></td>
                <td className="px-4 py-3"><div className="font-medium text-ink">{i.specialty}</div><div className="mt-0.5 flex items-center gap-2"><PriorityChip priority={i.priority} /><span className="line-clamp-1 max-w-[320px] text-sm text-muted-foreground">{i.reason}</span></div></td>
                <td className="px-4 py-3 font-medium text-ink">{STATUS_LABEL[i.status]}</td>
                <td className="px-4 py-3"><AlertBadge item={i} /></td>
                <td className="whitespace-nowrap px-4 py-3 text-ink/80">{fmtDayMonth(i.issuedAt)}</td>
                <td className="whitespace-nowrap px-4 py-3 text-ink/80">{i.status === "scrisoare_primita" ? "—" : <>{fmtDayMonth(i.expiresAt)}<span className="block text-xs text-muted-foreground">{i.daysToExpiry > 0 ? `în ${i.daysToExpiry} zile` : "expirat"}</span></>}</td>
                <td className="px-4 py-3 text-ink/80">{i.scheduledAt ? <>{fmtDateTime(i.scheduledAt)}<span className="block text-xs text-muted-foreground">{i.scheduledPlace}</span></> : "—"}</td>
                <td className="px-4 py-3 text-right">
                  {(i.status === "emisa" || i.status === "programata") && <CallButton referralId={i.id} urgent={i.alert.level === "rosu"} className="!px-3 !py-1.5" />}
                </td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={8} className="px-4 py-12 text-center text-muted-foreground">Nicio trimitere pentru filtrele alese.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">{rows.length} din {data.items.length} trimiteri afișate</p>
      <NewReferralDialog open={open} onClose={() => setOpen(false)} />
    </PageShell>
  );
}
