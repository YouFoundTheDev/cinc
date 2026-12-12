"use client";
import { useState } from "react";
import Link from "next/link";
import { Bot, ChevronDown, Phone, PhoneOff, Radio } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLiveData } from "@/lib/use-live";
import { fmtDateTime } from "@/lib/format";
import type { CallRow } from "@/app/api/calls/history/route";
import { CallButton } from "./call-button";
import { PageShell } from "./page-shell";

type Data = { calls: CallRow[] };
const MODE = { telefon: "Telefon", browser: "Browser", simulat: "Simulat" } as const;
const STATUS: Record<string, { label: string; tone: string }> = {
  initiat: { label: "Sună…", tone: "bg-accent text-bucla" },
  in_curs: { label: "În convorbire", tone: "bg-accent text-bucla" },
  incheiat: { label: "Încheiat", tone: "bg-verde-soft text-verde" },
  fara_raspuns: { label: "Fără răspuns", tone: "bg-galben-soft text-galben" },
  esuat: { label: "Eșuat", tone: "bg-rosu-soft text-rosu" },
};

export function CallsHistory({ initial, now, clockOffsetDays }: { initial: Data; now: string; clockOffsetDays: number }) {
  const { data, connected } = useLiveData<Data>("/api/calls/history", initial, { filter: (e) => e.kind === "call.updated" || e.kind === "demo.reset" });
  const [openId, setOpenId] = useState<string | null>(null);
  const done = data.calls.filter((c) => c.status === "incheiat").length;
  return (
    <PageShell title="Apeluri" now={now} clockOffsetDays={clockOffsetDays} connected={connected}
      subtitle={`${data.calls.length} apeluri ale agentului AI · ${done} încheiate cu rezumat în fișă · transcriptul și rezumatul sunt salvate pentru fiecare apel`}>
      {data.calls.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-hartie py-20 text-center text-muted-foreground" data-testid="calls-empty">
          <Phone className="mx-auto mb-3 size-10 text-bucla" aria-hidden />
          Niciun apel încă. Apasă „Sună pacientul” pe o trimitere de pe panou.
        </div>
      ) : (
        <ul className="space-y-3" data-testid="calls-list">
          {data.calls.map((c) => {
            const st = STATUS[c.status] ?? STATUS.incheiat; const open = openId === c.id;
            return (
              <li key={c.id} data-testid="call-row" data-status={c.status} className="rounded-2xl border border-border bg-hartie">
                <div className="flex items-center gap-4 px-5 py-4">
                  <div className="grid size-11 place-items-center rounded-full bg-accent text-bucla">{c.status === "fara_raspuns" || c.status === "esuat" ? <PhoneOff className="size-5" aria-hidden /> : c.status === "in_curs" || c.status === "initiat" ? <Radio className="size-5 animate-pulse" aria-hidden /> : <Phone className="size-5" aria-hidden />}</div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-3">
                      <Link href={`/pacient/${c.patientId}`} className="font-heading text-[1.1rem] font-semibold text-ink hover:underline">{c.patientName}</Link>
                      <span className="text-ink/70">· {c.specialty}</span>
                      <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", st.tone)}>{st.label}</span>
                      <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-ink/70">{MODE[c.mode as keyof typeof MODE] ?? c.mode}</span>
                    </div>
                    <p className="mt-1 line-clamp-1 text-[0.92rem] text-muted-foreground">{c.summary ?? (c.status === "fara_raspuns" ? "Pacientul nu a răspuns; SMS trimis." : "Fără rezumat încă.")}</p>
                  </div>
                  <div className="text-right text-sm text-muted-foreground">{fmtDateTime(c.startedAt)}<div>{c.lines} replici</div></div>
                  <CallButton referralId={c.referralId} className="!px-3 !py-1.5" />
                  <button type="button" onClick={() => setOpenId(open ? null : c.id)} aria-expanded={open} aria-label="Arată transcriptul" data-testid="call-toggle" className="rounded-md p-2 text-muted-foreground hover:bg-secondary"><ChevronDown className={cn("size-5 transition-transform", open && "rotate-180")} /></button>
                </div>
                {open && (
                  <div className="space-y-2 border-t border-border px-5 py-4" data-testid="call-transcript-view">
                    {c.summary && <p className="rounded-lg bg-verde-soft px-4 py-3 text-[0.95rem] text-ink"><b>Rezumat:</b> {c.summary}</p>}
                    {(c.transcript ?? []).map((l, i) => (
                      <div key={i} className={cn("flex", l.role === "agent" ? "justify-start" : "justify-end")}>
                        <div className={cn("max-w-[70%] rounded-2xl px-4 py-2 text-[0.93rem]", l.role === "agent" ? "bg-[#12414A] text-white" : "bg-secondary text-ink")}>
                          <div className="mb-0.5 flex items-center gap-1 text-xs font-semibold opacity-75">{l.role === "agent" ? <><Bot className="size-3" aria-hidden />Asistent AI</> : "Pacient"}</div>{l.text}
                        </div>
                      </div>
                    ))}
                    {(c.transcript ?? []).length === 0 && <p className="text-sm text-muted-foreground">Fără transcript.</p>}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </PageShell>
  );
}
