"use client";
import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, CheckCircle2, Link2, Loader2, ScrollText, ShieldCheck, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { fmtDateTime } from "@/lib/format";
import type { AuditRow, Verification } from "@/lib/audit";
import { AppHeader } from "./app-header";

export function AuditView({ initial }: { initial: AuditRow[] }) {
  const [rows, setRows] = useState(initial);
  const [result, setResult] = useState<Verification | null>(null);
  const [busy, setBusy] = useState(false);

  const verify = async () => {
    setBusy(true);
    const [v, list] = await Promise.all([
      fetch("/api/audit", { method: "POST" }).then((r) => r.json() as Promise<Verification>),
      new Promise((r) => setTimeout(r, 700)).then(() => fetch("/api/audit", { cache: "no-store" }).then((r) => r.json())),
    ]);
    setResult(v); setRows(list.rows); setBusy(false);
  };

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader connected clockOffsetDays={0} now={new Date().toISOString()} />
      <div className="mx-auto w-full max-w-[1500px] flex-1 px-10 py-6">
        <Link href="/" className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-bucla hover:underline"><ArrowLeft className="size-4" aria-hidden />Înapoi la panou</Link>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-3 text-3xl font-bold text-ink"><ScrollText className="size-8 text-bucla" aria-hidden />Jurnal de audit</h1>
            <p className="mt-1 max-w-2xl text-muted-foreground">Cine, când, ce date, în ce scop. Intrările sunt doar adăugate și legate prin hash: fiecare conține amprenta celei precedente, deci orice modificare ulterioară rupe lanțul.</p>
          </div>
          <button type="button" onClick={verify} disabled={busy} data-testid="audit-verify" className="inline-flex items-center gap-2 rounded-xl bg-bucla px-5 py-3 text-base font-semibold text-white transition-colors hover:bg-bucla/90 disabled:opacity-60">
            {busy ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <ShieldCheck className="size-5" aria-hidden />}Verifică integritatea jurnalului
          </button>
        </div>

        <AnimatePresence mode="wait">
          {result && (
            <motion.div key={String(result.ok) + result.count} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} role="status" data-testid="audit-result" data-ok={result.ok}
              className={cn("mt-5 flex items-start gap-3 rounded-xl border px-5 py-4", result.ok ? "border-verde/40 bg-verde-soft text-verde" : "border-rosu/50 bg-rosu-soft text-rosu")}>
              {result.ok ? <CheckCircle2 className="mt-0.5 size-6 shrink-0" aria-hidden /> : <TriangleAlert className="mt-0.5 size-6 shrink-0" aria-hidden />}
              <div>
                <div className="text-lg font-semibold">{result.ok ? `Lanț intact — ${result.count} intrări verificate` : `Integritate compromisă la intrarea #${result.brokenAt}`}</div>
                <p className="text-sm opacity-90">{result.ok ? <>Toate hash-urile se recalculează corect și fiecare intrare se leagă de precedenta. Ultimul hash: <code className="font-mono">{result.lastHash?.slice(0, 20)}…</code></> : result.reason}</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="mt-6 overflow-hidden rounded-2xl border border-border bg-hartie">
          <table className="w-full text-left text-[0.9rem]" data-testid="audit-table">
            <thead className="bg-secondary/60 text-sm text-muted-foreground">
              <tr><th className="px-4 py-3 font-medium">#</th><th className="px-4 py-3 font-medium">Când</th><th className="px-4 py-3 font-medium">Cine</th><th className="px-4 py-3 font-medium">Acțiune</th><th className="px-4 py-3 font-medium">Subiect</th><th className="px-4 py-3 font-medium">Scop · date</th><th className="px-4 py-3 font-medium"><Link2 className="inline size-4" aria-hidden /> Hash</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.seq} className={cn("border-t border-border align-top", result && !result.ok && r.seq === result.brokenAt && "bg-rosu-soft")} data-testid="audit-row" data-action={r.action}>
                  <td className="px-4 py-2.5 font-mono text-muted-foreground">{r.seq}</td>
                  <td className="whitespace-nowrap px-4 py-2.5">{fmtDateTime(r.ts)}</td>
                  <td className="px-4 py-2.5"><div className="font-medium text-ink">{r.actor}</div><div className="text-xs text-muted-foreground">{r.role}</div></td>
                  <td className="px-4 py-2.5 font-mono text-[0.82rem] text-ink">{r.action}</td>
                  <td className="px-4 py-2.5 font-mono text-[0.82rem]">{r.subject ?? "—"}</td>
                  <td className="max-w-[460px] px-4 py-2.5"><div className="text-ink">{r.purpose}</div>{r.data && <div className="text-xs text-muted-foreground">{r.data}</div>}</td>
                  <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground"><div title={r.hash}>{r.hash.slice(0, 10)}</div><div title={r.prev_hash} className="opacity-60">← {r.prev_hash.slice(0, 10)}</div></td>
                </tr>
              ))}
              {rows.length === 0 && <tr><td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">Nicio intrare încă.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
