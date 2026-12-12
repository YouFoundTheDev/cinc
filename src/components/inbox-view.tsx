"use client";
import { useState } from "react";
import Link from "next/link";
import { CheckCheck, FileCode2, HelpCircle, PhoneIncoming, ShieldAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLiveData } from "@/lib/use-live";
import { fmtDateTime } from "@/lib/format";
import type { InboxItem } from "@/lib/inbox";
import { CallButton } from "./call-button";
import { PageShell } from "./page-shell";

type Data = { items: InboxItem[]; count: number; urgent: number };
const KIND = {
  escaladare: { icon: ShieldAlert, label: "Predat de agentul AI", tone: "bg-rosu-soft text-rosu" },
  intrebare: { icon: HelpCircle, label: "Întrebare de la pacient", tone: "bg-galben-soft text-galben" },
  reapelare: { icon: PhoneIncoming, label: "Cere să fie sunat", tone: "bg-accent text-bucla" },
  scrisoare: { icon: FileCode2, label: "Scrisoare de validat", tone: "bg-albastru-soft text-albastru" },
} as const;

export function InboxView({ initial, now, clockOffsetDays }: { initial: Data; now: string; clockOffsetDays: number }) {
  const { data, connected } = useLiveData<Data>("/api/inbox", initial, { filter: (e) => ["referral.changed", "event.added", "inbox.changed", "hl7.received", "hl7.updated", "demo.reset", "circuit.closed"].includes(e.kind) });
  const [busy, setBusy] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const resolve = async (id: string) => {
    setBusy(id);
    await fetch(`/api/inbox/${id}/resolve`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ note: notes[id] }) });
    setBusy(null);
  };
  return (
    <PageShell title="Inbox" now={now} clockOffsetDays={clockOffsetDays} connected={connected}
      subtitle="Ce are nevoie de atenția medicului: cazuri predate de agentul AI, întrebări la care agentul nu are voie să răspundă și scrisori de validat.">
      {data.items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-hartie py-20 text-center" data-testid="inbox-empty">
          <CheckCheck className="mx-auto mb-3 size-10 text-verde" aria-hidden />
          <p className="font-heading text-xl font-semibold text-ink">Totul e la zi</p>
          <p className="mt-1 text-muted-foreground">Nicio predare sau întrebare în așteptare.</p>
        </div>
      ) : (
        <ul className="space-y-3" data-testid="inbox-list">
          {data.items.map((it) => {
            const k = KIND[it.kind]; const Icon = k.icon;
            return (
              <li key={it.id} data-testid="inbox-item" data-kind={it.kind} className={cn("rounded-2xl border bg-hartie p-5", it.urgent ? "border-rosu/55 shadow-[0_0_0_3px_rgba(184,50,42,0.08)]" : "border-border")}>
                <div className="flex items-start gap-4">
                  <div className={cn("grid size-11 shrink-0 place-items-center rounded-full", k.tone)}><Icon className="size-5" aria-hidden /></div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <Link href={it.link ?? `/pacient/${it.patientId}`} className="font-heading text-[1.15rem] font-semibold text-ink hover:underline">{it.patientName}</Link>
                      {it.specialty && <span className="text-ink/70">· {it.specialty}</span>}
                      <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", k.tone)}>{k.label}</span>
                      {it.urgent && <span className="rounded-full bg-rosu px-2.5 py-0.5 text-xs font-bold text-white">URGENT</span>}
                      <span className="ml-auto text-sm text-muted-foreground">{fmtDateTime(it.at)}</span>
                    </div>
                    <p className="mt-1.5 font-medium text-ink">{it.title}</p>
                    {it.detail && <p className="mt-0.5 text-[0.95rem] text-ink/75">{it.detail}</p>}
                    <div className="mt-3 flex flex-wrap items-center gap-2.5">
                      {it.kind === "scrisoare" ? (
                        <Link href={it.link!} className="rounded-lg bg-bucla px-4 py-2 text-sm font-semibold text-white hover:bg-bucla/90">Deschide și validează</Link>
                      ) : (
                        <>
                          <input value={notes[it.id] ?? ""} onChange={(e) => setNotes((n) => ({ ...n, [it.id]: e.target.value }))} placeholder="Notă (opțional): ce ați făcut" aria-label="Notă la rezolvare" className="min-w-[280px] rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" />
                          <button type="button" onClick={() => resolve(it.id)} disabled={busy === it.id} data-testid="inbox-resolve" className="inline-flex items-center gap-2 rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-ink/90 disabled:opacity-60"><CheckCheck className="size-4" aria-hidden />Marchează rezolvat</button>
                          <Link href={it.link ?? `/pacient/${it.patientId}`} className="rounded-lg border border-border px-4 py-2 text-sm font-semibold text-ink hover:bg-secondary">Deschide fișa</Link>
                          {it.referralId && <CallButton referralId={it.referralId} className="!px-3.5 !py-2" />}
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </PageShell>
  );
}
