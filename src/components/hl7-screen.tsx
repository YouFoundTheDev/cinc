"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, BadgeCheck, Ban, CheckCircle2, ChevronDown, CircleDashed, FileCode2, FileText, Hourglass, Loader2, Pill, Plus, RefreshCw, ShieldCheck, Sparkles, Stethoscope, TriangleAlert, Workflow } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLiveData } from "@/lib/use-live";
import { fmtDateTime } from "@/lib/format";
import type { schema } from "@/lib/db";
import type { Link as FhirLink } from "@/lib/hl7/fhir";
import type { SummaryResult } from "@/lib/hl7/summary";
import { AppHeader } from "./app-header";
import { useSessionUser } from "./session-context";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

export type Hl7Data = {
  message: typeof schema.hl7Messages.$inferSelect;
  segments: { index: number; name: string; fields: string[] }[];
  siblings: { id: string; type: string; status: string; receivedAt: string }[];
  patientName: string | null; patientId: string | null; specialty: string | null; referralStatus: string | null;
};

const TYPE_COLOR: Record<string, { bar: string; bg: string; dot: string; label: string }> = {
  Encounter: { bar: "#4C8FD1", bg: "rgba(76,143,209,.28)", dot: "#6EA8E0", label: "Encounter" },
  Condition: { bar: "#D9665B", bg: "rgba(217,102,91,.28)", dot: "#F2A39B", label: "Condition" },
  DocumentReference: { bar: "#8D979B", bg: "rgba(160,170,175,.30)", dot: "#C9CED1", label: "DocumentReference" },
  MedicationStatement: { bar: "#2FB5A6", bg: "rgba(95,208,196,.28)", dot: "#5FD0C4", label: "MedicationStatement" },
};

const FIELD_LABEL: Record<string, string> = {
  "MSH-3": "Aplicația emitentă", "MSH-4": "Unitatea emitentă", "MSH-7": "Data și ora mesajului", "MSH-9": "Tip mesaj", "MSH-10": "ID mesaj", "MSH-12": "Versiune HL7",
  "EVN-1": "Cod eveniment", "PID-3": "Identificator pacient (CNP sintetic)", "PID-5": "Nume pacient", "PID-7": "Data nașterii", "PID-8": "Sex",
  "PV1-3": "Locație", "PV1-7": "Medic curant", "PV1-10": "Serviciu", "PV1-19": "Număr vizită", "PV1-44": "Data prezentării", "PV1-45": "Data externării",
  "DG1-3": "Diagnostic (ICD-10)", "DG1-5": "Data diagnosticului", "TXA-2": "Tip document", "TXA-9": "Autor", "TXA-12": "ID document",
  "OBX-3": "Tip observație", "OBX-5": "Valoare / text", "ZBT-2": "ID trimitere (ServiceRequest)",
};

type Active = { resource?: string; segIndex?: number } | null;

export function Hl7Screen({ initial }: { initial: Hl7Data }) {
  const { data, connected } = useLiveData<Hl7Data>(`/api/hl7/${initial.message.id}`, initial, { filter: (e) => e.kind.startsWith("hl7.") || e.kind === "circuit.closed" });
  const { message: m } = data;
  const links = useMemo(() => (m.links ?? []) as unknown as FhirLink[], [m.links]);
  const resources = useMemo(() => ((m.fhirBundle as { entry?: { resource: Record<string, unknown> }[] } | null)?.entry ?? []).map((e) => e.resource), [m.fhirBundle]);
  const [active, setActive] = useState<Active>(null);
  const [dialog, setDialog] = useState(false);
  const isLetter = m.messageType !== "ADT^A03";
  const pending = m.status === "in_asteptare";
  const summary = m.summary as unknown as SummaryResult | null;
  const isMedic = useSessionUser()?.role === "medic";

  const activeLink = active?.resource ? links.find((l) => l.resource === active.resource) : null;
  const hlFields = new Set<string>();
  const hlSegs = new Set<number>();
  if (activeLink) for (const s of activeLink.sources) { hlSegs.add(s.segIndex); s.fields.forEach((f) => hlFields.add(`${s.segIndex}:${f}`)); }
  const activeType = activeLink?.type;
  const resourcesForSeg = (segIndex: number) => links.filter((l) => l.sources.some((s) => s.segIndex === segIndex));
  const segHover = active?.segIndex !== undefined ? new Set(resourcesForSeg(active.segIndex).map((l) => l.resource)) : null;

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      <AppHeader connected={connected} clockOffsetDays={0} now={m.receivedAt} />
      <div className="flex shrink-0 items-center justify-between gap-6 px-10 pb-3 pt-4">
        <div>
          <Link href="/" className="mb-1 inline-flex items-center gap-1.5 text-sm font-medium text-bucla hover:underline"><ArrowLeft className="size-4" aria-hidden />Înapoi la panou</Link>
          <h1 className="flex items-center gap-3 text-[1.9rem] font-bold text-ink" data-testid="hl7-title">
            <FileCode2 className="size-7 text-bucla" aria-hidden />Mesaj HL7 primit
            <span className="rounded-lg bg-ink px-2.5 py-1 font-mono text-base font-medium text-white" data-testid="hl7-type">{m.messageType}</span>
            <StatusChip status={m.status} valid={m.valid} />
          </h1>
          <p className="mt-1 text-muted-foreground">
            {data.patientName ? <>Pacient: <Link href={`/pacient/${data.patientId}`} className="font-medium text-ink hover:underline">{data.patientName}</Link> · {data.specialty} · </> : null}primit {fmtDateTime(m.receivedAt)}
          </p>
        </div>
        {data.siblings.length > 1 && (
          <nav className="flex gap-1 rounded-xl bg-secondary p-1" aria-label="Mesajele acestei trimiteri">
            {data.siblings.map((s) => (
              <Link key={s.id} href={`/hl7/${s.id}`} className={cn("rounded-lg px-3.5 py-2 text-sm font-medium", s.id === m.id ? "bg-hartie text-ink shadow-sm" : "text-muted-foreground hover:text-ink")}>
                {s.type === "ADT^A03" ? "Externare" : "Scrisoare"} <span className="font-mono text-xs opacity-70">{s.type}</span>
              </Link>
            ))}
          </nav>
        )}
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-2 gap-5 px-10 pb-5">
        {/* STÂNGA: mesajul brut */}
        <section aria-label="Mesaj HL7 brut" className="flex min-h-0 flex-col overflow-hidden rounded-2xl bg-[#0C2229] text-white ring-1 ring-black/10">
          <header className="flex items-center justify-between border-b border-white/10 px-5 py-3 text-sm">
            <span className="font-semibold">HL7 v2 · mesaj brut</span>
            <span className="text-white/55">{data.segments.length} segmente</span>
          </header>
          <div className="min-h-0 flex-1 overflow-auto px-3 py-3 font-mono text-[0.84rem] leading-relaxed" data-testid="hl7-raw">
            {m.valid === false && !data.segments.length ? <pre className="whitespace-pre-wrap p-3 text-white/80">{m.raw}</pre> : data.segments.map((s) => {
              const rs = resourcesForSeg(s.index);
              const segActive = hlSegs.has(s.index) || active?.segIndex === s.index;
              const color = activeType ? TYPE_COLOR[activeType]?.bg : "rgba(255,255,255,.10)";
              return (
                <div
                  key={s.index}
                  data-testid={`seg-${s.name}`} data-seg={s.index} data-active={segActive || undefined}
                  onMouseEnter={() => rs.length && setActive({ segIndex: s.index })} onMouseLeave={() => setActive(null)}
                  className={cn("flex gap-2 rounded-md px-2 py-1 transition-colors", rs.length && "cursor-pointer")}
                  style={segActive ? { background: color ?? "rgba(255,255,255,.10)" } : undefined}
                >
                  <span className="mt-1 flex w-5 shrink-0 flex-col gap-0.5" aria-hidden>
                    {rs.map((l) => <i key={l.resource} className="block size-1.5 rounded-full" style={{ background: TYPE_COLOR[l.type]?.dot }} />)}
                  </span>
                  <span className="w-9 shrink-0 font-semibold text-[#8FE5DB]">{s.name}</span>
                  <span className="min-w-0 break-words">
                    {s.fields.slice(s.name === "MSH" ? 2 : 1).map((f, i) => {
                      const n = i + (s.name === "MSH" ? 2 : 1);
                      const on = hlFields.has(`${s.index}:${n}`);
                      const label = FIELD_LABEL[`${s.name}-${n}`];
                      return (
                        <span key={n}>
                          <span className="text-white/30">|</span>
                          <span title={label ? `${s.name}-${n} · ${label}` : `${s.name}-${n}`} className={cn("rounded px-[1px]", on && "bg-white/25 text-white underline decoration-white/60 underline-offset-2", !on && "text-white/85")}>{f}</span>
                        </span>
                      );
                    })}
                  </span>
                </div>
              );
            })}
          </div>
          {m.errors && m.errors.length > 0 && (
            <div className="border-t border-white/10 bg-rosu/20 px-5 py-3 text-sm" role="alert" data-testid="hl7-errors">
              <div className="mb-1 flex items-center gap-2 font-semibold text-[#FFB4AC]"><TriangleAlert className="size-4" aria-hidden />Mesaj respins la validare</div>
              <ul className="list-inside list-disc text-white/80">{m.errors.map((e) => <li key={e}>{e}</li>)}</ul>
            </div>
          )}
        </section>

        {/* DREAPTA: resursele FHIR */}
        <section aria-label="Resurse FHIR rezultate" className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-border bg-hartie">
          <header className="flex items-center justify-between border-b border-border px-5 py-3 text-sm">
            <span className="flex items-center gap-2 font-semibold text-ink"><Workflow className="size-4 text-bucla" aria-hidden />FHIR R4 · resurse create în serverul FHIR</span>
            <span className="text-muted-foreground">{resources.length} resurse</span>
          </header>
          <div className="min-h-0 flex-1 space-y-3 overflow-auto p-4" data-testid="fhir-resources">
            {resources.map((r) => {
              const key = `${r.resourceType}/${r.id}`;
              const link = links.find((l) => l.resource === key);
              const hot = active?.resource === key || segHover?.has(key);
              return (
                <ResourceCard key={key} resource={r} link={link} hot={!!hot} onEnter={() => setActive({ resource: key })} onLeave={() => setActive(null)} />
              );
            })}
            {resources.length === 0 && <p className="p-6 text-center text-muted-foreground">Nu s-au creat resurse FHIR (mesaj respins).</p>}
            {isLetter && resources.length > 0 && <ClosingCards referralId={m.referralId ?? ""} pending={pending} validated={m.status === "validat"} />}
          </div>
        </section>
      </div>

      {isLetter && m.valid && (
        <footer className="flex shrink-0 items-center justify-between gap-6 border-t border-border bg-hartie px-10 py-4" data-testid="hl7-footer">
          <div className="flex min-w-0 items-center gap-3">
            <Sparkles className="size-6 shrink-0 text-bucla" aria-hidden />
            <div className="min-w-0">
              <div className="font-semibold text-ink">Ce s-a schimbat</div>
              <p className="truncate text-sm text-muted-foreground" data-testid="hl7-summary-line">
                {summary ? summary.summary.rezumat_scurt : <span className="inline-flex items-center gap-2"><Loader2 className="size-4 animate-spin" aria-hidden />Claude pregătește rezumatul…</span>}
              </p>
            </div>
          </div>
          {pending ? (
            <button type="button" disabled={!summary} onClick={() => setDialog(true)} data-testid="hl7-review" className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-bucla px-5 py-3 text-base font-semibold text-white transition-colors hover:bg-bucla/90 disabled:opacity-50">
              <ShieldCheck className="size-5" aria-hidden />Revizuiește și validează
            </button>
          ) : (
            <span className="inline-flex items-center gap-2 rounded-xl bg-verde-soft px-4 py-2.5 font-semibold text-verde"><BadgeCheck className="size-5" aria-hidden />{m.status === "validat" ? `Validat de ${m.validatedBy}` : "Respins"}</span>
          )}
        </footer>
      )}

      {summary && <SummaryDialog open={dialog} onClose={() => setDialog(false)} summary={summary} message={m} patientId={data.patientId} canValidate={isMedic} />}
    </div>
  );
}

function StatusChip({ status, valid }: { status: string; valid: boolean }) {
  if (!valid) return <span className="inline-flex items-center gap-1.5 rounded-full bg-rosu-soft px-3 py-1 text-sm font-semibold text-rosu"><Ban className="size-4" aria-hidden />Respins</span>;
  if (status === "in_asteptare") return <span className="inline-flex items-center gap-1.5 rounded-full bg-galben-soft px-3 py-1 text-sm font-semibold text-galben" data-testid="hl7-status"><Hourglass className="size-4" aria-hidden />Așteaptă validarea</span>;
  return <span className="inline-flex items-center gap-1.5 rounded-full bg-verde-soft px-3 py-1 text-sm font-semibold text-verde" data-testid="hl7-status"><CheckCircle2 className="size-4" aria-hidden />Procesat</span>;
}

function factsOf(r: Record<string, unknown>): string[] {
  const g = (o: unknown, ...p: string[]) => p.reduce<unknown>((a, k) => (a as Record<string, unknown> | undefined)?.[k], o);
  switch (r.resourceType) {
    case "Encounter": return [`Stare: ${r.status}`, `Perioadă: ${fmtDateTime(String(g(r, "period", "start")))} → ${fmtDateTime(String(g(r, "period", "end")))}`, `Serviciu: ${g(r, "serviceType", "text")}`];
    case "Condition": return [`${g(r, "code", "text")}`, `ICD-10: ${(g(r, "code", "coding") as { code: string }[])?.[0]?.code}`, `Verificare: ${(g(r, "verificationStatus", "coding") as { code: string }[])?.[0]?.code}`];
    case "DocumentReference": return [`${g(r, "type", "text")} · ${r.docStatus}`, `Autor: ${(r.author as { display: string }[] | undefined)?.[0]?.display ?? "—"}`, `Fișier: ${(g(r, "content") as { attachment: { contentType: string } }[])?.[0]?.attachment.contentType}`];
    case "MedicationStatement": return [`${g(r, "medicationCodeableConcept", "text")}`, `Stare: ${r.status}`, `${(r.note as { text: string }[] | undefined)?.[0]?.text ?? ""}`];
    default: return [];
  }
}

function ResourceCard({ resource, link, hot, onEnter, onLeave }: { resource: Record<string, unknown>; link?: FhirLink; hot: boolean; onEnter: () => void; onLeave: () => void }) {
  const [json, setJson] = useState(false);
  const c = TYPE_COLOR[String(resource.resourceType)] ?? TYPE_COLOR.Encounter;
  const Icon = { Encounter: Stethoscope, Condition: TriangleAlert, DocumentReference: FileText, MedicationStatement: Pill }[String(resource.resourceType)] ?? FileText;
  return (
    <motion.div
      layout onMouseEnter={onEnter} onMouseLeave={onLeave}
      data-testid={`fhir-${resource.resourceType}`} data-hot={hot || undefined}
      className="relative overflow-hidden rounded-xl border bg-background py-3 pl-5 pr-4 transition-shadow"
      style={{ borderColor: hot ? c.bar : "var(--border)", boxShadow: hot ? `0 0 0 3px ${c.bg}` : undefined }}
    >
      <span aria-hidden className="absolute inset-y-0 left-0 w-1.5" style={{ background: c.bar }} />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 font-semibold text-ink"><Icon className="size-4" style={{ color: c.bar }} aria-hidden />{String(resource.resourceType)}<span className="font-mono text-xs font-normal text-muted-foreground">{String(resource.id)}</span></div>
          <ul className="mt-1 text-[0.9rem] text-ink/80">{factsOf(resource).filter(Boolean).map((f, i) => <li key={i}>{f}</li>)}</ul>
        </div>
        <button type="button" onClick={() => setJson((j) => !j)} aria-expanded={json} className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-secondary">JSON<ChevronDown className={cn("size-3.5 transition-transform", json && "rotate-180")} aria-hidden /></button>
      </div>
      {link && (
        <div className="mt-2 flex flex-wrap gap-1.5" data-secondary>
          {link.sources.map((s, i) => <span key={i} className="rounded px-1.5 py-0.5 font-mono text-[0.7rem] font-medium text-ink/80" style={{ background: c.bg }}>{s.segName}{s.fields.length ? `-${s.fields.join(",")}` : ""}</span>)}
        </div>
      )}
      {json && <pre className="mt-3 max-h-64 overflow-auto rounded-lg bg-[#0C2229] p-3 font-mono text-xs leading-relaxed text-[#CFE6E2]">{JSON.stringify(resource, null, 2)}</pre>}
    </motion.div>
  );
}

function ClosingCards({ referralId, pending, validated }: { referralId: string; pending: boolean; validated: boolean }) {
  const n = referralId.slice(2);
  const items = [["ServiceRequest", `sr-${n}`, "completed"], ["Task", `t-${n}`, "completed"]];
  return (
    <div className="space-y-2 pt-1">
      <p className="text-sm font-medium text-muted-foreground">{validated ? "Actualizate la validarea medicului" : "Se actualizează la validarea medicului"}</p>
      {items.map(([t, id, st]) => (
        <div key={t} className={cn("flex items-center gap-3 rounded-xl border px-4 py-2.5", validated ? "border-verde/40 bg-verde-soft" : "border-dashed border-border bg-transparent")}>
          {validated ? <CheckCircle2 className="size-5 text-verde" aria-hidden /> : <CircleDashed className="size-5 text-muted-foreground" aria-hidden />}
          <span className="font-semibold text-ink">{t}</span><span className="font-mono text-xs text-muted-foreground">{id}</span>
          <span className={cn("ml-auto rounded px-2 py-0.5 text-xs font-semibold", validated ? "bg-verde text-white" : "bg-secondary text-muted-foreground")}>{validated ? st : `→ ${st}`}</span>
        </div>
      ))}
      {pending && <span className="sr-only">Așteaptă validarea</span>}
    </div>
  );
}

const CHANGE = {
  inceput: { icon: Plus, label: "Început", tone: "bg-verde-soft text-verde" },
  oprit: { icon: Ban, label: "Oprit", tone: "bg-rosu-soft text-rosu" },
  modificat: { icon: RefreshCw, label: "Modificat", tone: "bg-galben-soft text-galben" },
} as const;

function SummaryDialog({ open, onClose, summary, message, patientId, canValidate }: { canValidate: boolean; open: boolean; onClose: () => void; summary: SummaryResult; message: Hl7Data["message"]; patientId: string | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState<"validate" | "reject" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const s = summary.summary;
  const act = async (kind: "validate" | "reject") => {
    setBusy(kind); setError(null);
    const res = await fetch(`/api/hl7/${message.id}/${kind}`, { method: "POST" });
    if (!res.ok) { setError((await res.json()).error ?? "Eroare"); setBusy(null); return; }
    onClose();
    if (kind === "validate") setTimeout(() => router.push("/"), 4300);
    setBusy(null);
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex! max-h-[94dvh] w-[min(980px,96vw)] max-w-none flex-col gap-0 overflow-hidden p-0 sm:max-w-none" data-testid="summary-dialog">
        {/* corpul derulează; antetul „Ce s-a schimbat” și butoanele rămân mereu vizibile */}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5 pt-5 min-[1600px]:px-8 min-[1600px]:pb-6 min-[1600px]:pt-7">
          <DialogTitle className="flex items-center gap-2 font-heading text-[1.4rem] font-bold text-ink min-[1600px]:text-[1.7rem]"><Sparkles className="size-6 text-bucla" aria-hidden />Ce s-a schimbat</DialogTitle>
          <DialogDescription className="mt-1 text-base text-ink/80" data-testid="summary-headline">{s.rezumat_scurt}</DialogDescription>

          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <span className="rounded-full bg-secondary px-3 py-1 font-medium text-ink" data-testid="summary-source">
              {summary.source === "claude" ? `Generat de Claude (${summary.model}${summary.provider === "openrouter" ? " · OpenRouter" : ""})` : "Calculat local — fără Claude API"}
            </span>
            <span className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium", summary.consistency.ok ? "bg-verde-soft text-verde" : "bg-galben-soft text-galben")}>
              {summary.consistency.ok ? <CheckCircle2 className="size-4" aria-hidden /> : <TriangleAlert className="size-4" aria-hidden />}
              {summary.consistency.ok ? "Verificat față de mesajul HL7" : "Diferențe față de mesajul HL7"}
            </span>
            {summary.note && <span className="text-muted-foreground">{summary.note}</span>}
          </div>
          {!summary.consistency.ok && <ul className="mt-2 list-inside list-disc text-sm text-galben">{summary.consistency.problems.map((p) => <li key={p}>{p}</li>)}</ul>}

          <div className="mt-4 grid grid-cols-2 gap-4 min-[1600px]:mt-6 min-[1600px]:gap-5">
            <section className="rounded-xl border border-border p-4 min-[1600px]:p-5">
              <h3 className="mb-3 flex items-center gap-2 font-semibold text-ink"><Stethoscope className="size-5 text-bucla" aria-hidden />Diagnostic</h3>
              {s.diagnostic_nou.exista ? (
                <div data-testid="summary-dx">
                  <span className="mb-1 inline-block rounded bg-rosu-soft px-2 py-0.5 text-xs font-bold text-rosu">NOU</span>
                  <p className="text-base font-semibold text-ink min-[1600px]:text-lg">{s.diagnostic_nou.denumire}</p>
                  <p className="font-mono text-sm text-muted-foreground">ICD-10 {s.diagnostic_nou.cod_icd10}</p>
                  {s.diagnostic_nou.observatii && <p className="mt-1 text-sm text-ink/75">{s.diagnostic_nou.observatii}</p>}
                </div>
              ) : <p className="text-muted-foreground">Niciun diagnostic nou.</p>}
            </section>
            <section className="rounded-xl border border-border p-4 min-[1600px]:p-5">
              <h3 className="mb-3 flex items-center gap-2 font-semibold text-ink"><Pill className="size-5 text-bucla" aria-hidden />Medicație</h3>
              <ul className="space-y-2.5" data-testid="summary-meds">
                {s.medicatie.map((m) => {
                  const c = CHANGE[m.schimbare]; const Icon = c.icon;
                  return (
                    <li key={m.medicament + m.schimbare} className="flex items-start gap-3" data-change={m.schimbare}>
                      <span className={cn("inline-flex w-[5.6rem] shrink-0 items-center justify-center gap-1 rounded-md px-2 py-1 text-xs font-bold", c.tone)}><Icon className="size-3.5" aria-hidden />{c.label}</span>
                      <div className="min-w-0 text-[0.95rem]"><span className="font-semibold text-ink">{m.medicament}</span> <span className="text-ink/75">{m.detalii}</span>{!m.in_lista_cabinetului && m.schimbare !== "inceput" && <span className="block text-xs text-galben">nu figura în lista cabinetului</span>}</div>
                    </li>
                  );
                })}
                {s.medicatie.length === 0 && <li className="text-muted-foreground">Fără modificări de medicație.</li>}
              </ul>
            </section>
          </div>

          {(s.recomandari_din_scrisoare.length > 0 || s.de_verificat.length > 0) && (
            <div className="mt-4 grid grid-cols-2 gap-4 text-[0.9rem] min-[1600px]:mt-5 min-[1600px]:gap-5 min-[1600px]:text-[0.95rem]">
              <section><h3 className="mb-1.5 font-semibold text-ink">Din scrisoare</h3><ul className="list-inside list-disc text-ink/80">{s.recomandari_din_scrisoare.map((r) => <li key={r}>{r}</li>)}</ul></section>
              {s.de_verificat.length > 0 && <section><h3 className="mb-1.5 font-semibold text-galben">De verificat</h3><ul className="list-inside list-disc text-ink/80">{s.de_verificat.map((r) => <li key={r}>{r}</li>)}</ul></section>}
            </div>
          )}
          <p className="mt-5 text-xs text-muted-foreground">Rezumat informativ, generat din scrisoare; nu conține sfaturi medicale și nu înlocuiește documentul. Fișa se actualizează doar după validarea dumneavoastră.{patientId ? "" : ""}</p>
          {!canValidate && <p className="mt-3 rounded-lg bg-galben-soft px-3 py-2 text-sm font-medium text-galben" data-testid="summary-readonly">Doar medicul poate valida rezumatul și închide circuitul. Puteți doar consulta conținutul.</p>}
          {error && <p className="mt-3 text-sm font-medium text-rosu" role="alert">{error}</p>}
        </div>
        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-border bg-secondary/50 px-5 py-3 min-[1600px]:px-8 min-[1600px]:py-4">
          <button type="button" onClick={() => act("reject")} disabled={!!busy || !canValidate} className="rounded-lg px-4 py-2.5 font-medium text-ink/70 hover:bg-secondary" data-testid="summary-reject">Respinge</button>
          <div className="flex gap-3">
            <button type="button" onClick={onClose} className="rounded-lg border border-border bg-hartie px-4 py-2.5 font-medium text-ink hover:bg-secondary">Mai târziu</button>
            <AnimatePresence>
              <motion.button type="button" onClick={() => act("validate")} data-testid="summary-validate" disabled={!!busy || !canValidate} whileTap={{ scale: 0.98 }} className="inline-flex items-center gap-2 rounded-lg bg-bucla px-5 py-2.5 text-base font-semibold text-white hover:bg-bucla/90 disabled:opacity-60">
                {busy === "validate" ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <BadgeCheck className="size-5" aria-hidden />}Validează și închide circuitul
              </motion.button>
            </AnimatePresence>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
