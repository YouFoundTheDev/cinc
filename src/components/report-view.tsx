"use client";
import { Activity, CalendarCheck2, Hourglass, MailCheck, Phone, ShieldAlert, Siren, Timer } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLiveData } from "@/lib/use-live";
import type { Report } from "@/lib/report";
import { PageShell } from "./page-shell";

function Kpi({ icon: Icon, label, value, unit, hint, tone }: { icon: React.ComponentType<{ className?: string }>; label: string; value: React.ReactNode; unit?: string; hint?: string; tone?: string }) {
  return (
    <div className="rounded-2xl border border-border bg-hartie p-5" data-testid="kpi">
      <div className={cn("mb-3 grid size-10 place-items-center rounded-xl", tone ?? "bg-accent text-bucla")}><Icon className="size-5" /></div>
      <div className="font-heading text-[2.6rem] font-extrabold leading-none text-ink">{value}<span className="ml-1 text-lg font-semibold text-muted-foreground">{unit}</span></div>
      <div className="mt-1.5 font-medium text-ink">{label}</div>
      {hint && <div className="mt-0.5 text-sm text-muted-foreground">{hint}</div>}
    </div>
  );
}

function Bar({ label, n, max, color, sub }: { label: string; n: number; max: number; color: string; sub?: string }) {
  return (
    <div className="grid grid-cols-[170px_1fr_56px] items-center gap-3 py-1.5">
      <div className="text-[0.95rem] font-medium text-ink">{label}{sub && <span className="block text-xs font-normal text-muted-foreground">{sub}</span>}</div>
      <div className="h-7 overflow-hidden rounded-lg bg-secondary"><div className="h-full rounded-lg transition-all duration-700" style={{ width: `${max ? Math.max(3, (n / max) * 100) : 0}%`, background: color }} /></div>
      <div className="text-right font-heading text-lg font-bold tabular-nums text-ink">{n}</div>
    </div>
  );
}

export function ReportView({ initial, now, clockOffsetDays }: { initial: Report; now: string; clockOffsetDays: number }) {
  const { data: r, connected } = useLiveData<Report>("/api/raport", initial, { filter: (e) => ["referral.changed", "call.updated", "circuit.closed", "demo.reset", "clock.changed", "event.added"].includes(e.kind) });
  const lost = (r.byStatus.expirata ?? 0) + (r.byStatus.blocata ?? 0);
  const maxF = Math.max(1, ...r.funnel.map((f) => f.n));
  const maxB = Math.max(1, ...r.barriers.map((b) => b.n));
  return (
    <PageShell title="Raport" now={now} clockOffsetDays={clockOffsetDays} connected={connected}
      subtitle="Cât din circuit se închide și unde se pierde: indicatori calculați live din trimiterile cabinetului (date sintetice).">
      <div className="grid grid-cols-4 gap-4" data-testid="kpis">
        <Kpi icon={MailCheck} label="Scrisori înapoi la cabinet" value={r.byStatus.scrisoare_primita ?? 0} hint={`din ${r.total} trimiteri în evidență`} tone="bg-verde-soft text-verde" />
        <Kpi icon={Siren} label="Trimiteri pierdute" value={lost} hint="expirate sau blocate" tone="bg-rosu-soft text-rosu" />
        <Kpi icon={CalendarCheck2} label="Până la programare" value={r.avgDaysToSchedule ?? "—"} unit={r.avgDaysToSchedule !== null ? "zile" : ""} hint="în medie, de la emitere" tone="bg-albastru-soft text-albastru" />
        <Kpi icon={Timer} label="Până la scrisoare" value={r.avgDaysToClose ?? "—"} unit={r.avgDaysToClose !== null ? "zile" : ""} hint="în medie, circuit închis" tone="bg-accent text-bucla" />
      </div>

      <div className="mt-6 grid grid-cols-2 gap-6">
        <section className="rounded-2xl border border-border bg-hartie p-6" aria-label="Pâlnia circuitului">
          <h2 className="mb-3 flex items-center gap-2 text-lg font-bold text-ink"><Activity className="size-5 text-bucla" aria-hidden />Pâlnia circuitului</h2>
          {r.funnel.map((f, i) => <Bar key={f.label} label={f.label} n={f.n} max={maxF} color={["#2A5C86", "#0E6B66", "#2FB5A6", "#1C7449"][i]} sub={i ? `${Math.round((f.n / Math.max(1, r.funnel[0].n)) * 100)}% din emise` : undefined} />)}
          <p className="mt-3 text-sm text-muted-foreground">Fiecare etapă pierdută este un pacient care nu a ajuns la specialist sau a cărui scrisoare nu s-a întors.</p>
        </section>

        <section className="rounded-2xl border border-border bg-hartie p-6" aria-label="De ce se blochează pacienții">
          <h2 className="mb-3 flex items-center gap-2 text-lg font-bold text-ink"><Hourglass className="size-5 text-bucla" aria-hidden />De ce se blochează pacienții</h2>
          {r.barriers.length ? r.barriers.map((b) => <Bar key={b.label} label={b.label[0].toUpperCase() + b.label.slice(1)} n={b.n} max={maxB} color="#B7791F" />) : <p className="py-6 text-muted-foreground">Nicio barieră notată încă. Apar când agentul AI sau asistentul o înregistrează.</p>}
          <p className="mt-3 text-sm text-muted-foreground">Barierele sunt notate de agentul vocal în timpul apelului și de asistent(ă) în fișă.</p>
        </section>

        <section className="rounded-2xl border border-border bg-hartie p-6" aria-label="Agentul vocal AI">
          <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-ink"><Phone className="size-5 text-bucla" aria-hidden />Agentul vocal AI</h2>
          <dl className="grid grid-cols-3 gap-4">
            {[["Apeluri", r.calls.total], ["Încheiate cu rezumat", r.calls.completed], ["Fără răspuns (SMS)", r.calls.noAnswer], ["Programări făcute de agent", r.calls.scheduledByAgent], ["Predate medicului", r.calls.escalated], ["Întrebări notate", r.calls.questions]].map(([l, v]) => (
              <div key={l as string} className="rounded-xl bg-secondary/60 px-4 py-3"><dd className="font-heading text-3xl font-extrabold text-ink">{v}</dd><dt className="text-sm text-muted-foreground">{l}</dt></div>
            ))}
          </dl>
          <p className="mt-4 flex items-start gap-2 text-sm text-muted-foreground"><ShieldAlert className="mt-0.5 size-4 shrink-0 text-bucla" aria-hidden />Agentul se ocupă doar de logistică și nu dă sfaturi medicale; orice simptom nou este predat imediat medicului.</p>
        </section>

        <section className="rounded-2xl border border-border bg-hartie p-6" aria-label="Trimiteri urgente">
          <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-ink"><Siren className="size-5 text-rosu" aria-hidden />Urgente și oncologice</h2>
          <div className="flex items-end gap-4">
            <div className="font-heading text-5xl font-extrabold text-ink">{r.urgentScheduledIn7.of ? Math.round((r.urgentScheduledIn7.ok / r.urgentScheduledIn7.of) * 100) : 0}<span className="text-2xl text-muted-foreground">%</span></div>
            <p className="pb-1.5 text-ink/80">programate în cel mult 7 zile ({r.urgentScheduledIn7.ok} din {r.urgentScheduledIn7.of} programate)</p>
          </div>
          <p className="mt-3 text-sm text-muted-foreground">{r.alerts} alerte generate automat de CINC până acum (roșu: urgentă neprogramată după 7 zile; galben: expiră în ≤5 zile sau scrisoare întârziată).</p>
        </section>
      </div>

      <section className="mt-6 overflow-hidden rounded-2xl border border-border bg-hartie" aria-label="Pe specialități">
        <h2 className="border-b border-border px-6 py-4 text-lg font-bold text-ink">Pe specialități</h2>
        <table className="w-full text-left text-[0.95rem]" data-testid="spec-table">
          <thead className="bg-secondary/60 text-sm text-muted-foreground"><tr><th className="px-6 py-2.5 font-medium">Specialitate</th><th className="px-4 py-2.5 font-medium">Total</th><th className="px-4 py-2.5 font-medium">În curs</th><th className="px-4 py-2.5 font-medium">Circuit închis</th><th className="px-4 py-2.5 font-medium">Pierdute</th></tr></thead>
          <tbody>
            {r.bySpecialty.map((s) => (
              <tr key={s.specialty} className="border-t border-border">
                <td className="px-6 py-2.5 font-medium text-ink">{s.specialty}</td><td className="px-4 py-2.5 tabular-nums">{s.total}</td><td className="px-4 py-2.5 tabular-nums">{s.open}</td>
                <td className="px-4 py-2.5 tabular-nums text-verde">{s.closed}</td><td className={cn("px-4 py-2.5 tabular-nums", s.lost && "font-semibold text-rosu")}>{s.lost}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </PageShell>
  );
}
