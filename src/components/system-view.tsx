"use client";
import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, CircleAlert, Loader2, RefreshCw, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Check } from "@/lib/health";
import { PageShell } from "./page-shell";

type Data = { checks: Check[]; ready: boolean; at: string };
const ICON = { ok: [CheckCircle2, "text-verde bg-verde-soft"], warn: [CircleAlert, "text-galben bg-galben-soft"], fail: [XCircle, "text-rosu bg-rosu-soft"] } as const;

export function SystemView({ now, clockOffsetDays }: { now: string; clockOffsetDays: number }) {
  const [data, setData] = useState<Data | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    setBusy(true);
    try { setData(await (await fetch("/api/sistem", { cache: "no-store" })).json()); } finally { setBusy(false); }
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- încărcăm verificările la deschiderea ecranului
  useEffect(() => { void load(); }, [load]);
  const fails = data?.checks.filter((c) => c.status === "fail").length ?? 0;
  const warns = data?.checks.filter((c) => c.status === "warn").length ?? 0;
  return (
    <PageShell title="Sistem" now={now} clockOffsetDays={clockOffsetDays}
      subtitle="Verificare înainte de prezentare: baza de date, FHIR, tunelul către agent, telefonia, AI-ul și jurnalul de audit."
      actions={<button type="button" onClick={load} disabled={busy} data-testid="sys-refresh" className="inline-flex items-center gap-2 rounded-xl bg-[#5FD0C4] px-5 py-3 font-semibold text-ink hover:bg-[#7ADBD0] disabled:opacity-60">{busy ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <RefreshCw className="size-5" aria-hidden />}Verifică din nou</button>}>
      {data && (
        <div role="status" data-testid="sys-banner" data-ready={data.ready} className={cn("mb-5 flex items-center gap-3 rounded-2xl px-6 py-4 font-heading text-xl font-bold", fails ? "bg-rosu-soft text-rosu" : warns ? "bg-galben-soft text-galben" : "bg-verde-soft text-verde")}>
          {fails ? <XCircle className="size-7" aria-hidden /> : warns ? <CircleAlert className="size-7" aria-hidden /> : <CheckCircle2 className="size-7" aria-hidden />}
          {fails ? `${fails} probleme de rezolvat înainte de prezentare` : warns ? `Gata de prezentare, cu ${warns} ${warns === 1 ? "avertisment" : "avertismente"}` : "Totul funcționează — gata de prezentare"}
        </div>
      )}
      <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-hartie" data-testid="sys-list">
        {(data?.checks ?? []).map((c) => {
          const [Icon, tone] = ICON[c.status];
          return (
            <li key={c.id} data-testid="sys-check" data-id={c.id} data-status={c.status} className="flex items-center gap-4 px-6 py-4">
              <div className={cn("grid size-10 shrink-0 place-items-center rounded-full", tone)}><Icon className="size-5" aria-hidden /></div>
              <div className="min-w-0 flex-1"><div className="font-medium text-ink">{c.label}</div><div className="text-[0.92rem] text-muted-foreground">{c.detail}</div></div>
              <span className={cn("rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide", tone)}>{c.status === "ok" ? "OK" : c.status === "warn" ? "Atenție" : "Eroare"}</span>
            </li>
          );
        })}
        {!data && <li className="flex items-center gap-3 px-6 py-10 text-muted-foreground"><Loader2 className="size-5 animate-spin" aria-hidden />Se verifică…</li>}
      </ul>
    </PageShell>
  );
}
