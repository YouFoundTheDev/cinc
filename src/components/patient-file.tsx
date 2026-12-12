"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, MapPin, NotebookPen, Phone, Pill, Plus, Stethoscope } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLiveData } from "@/lib/use-live";
import type { PatientFileData } from "@/lib/referrals/queries";
import { fmtDate } from "@/lib/format";
import { AppHeader } from "./app-header";
import { AlertBadge, PriorityChip } from "./alert-badge";
import { CallButton, SmsButton } from "./call-button";
import { LoopMark } from "./loop-mark";
import { StageRing } from "./stage-ring";
import { STAGES, STATUS_LABEL } from "./stages";
import { Timeline } from "./timeline";
import { NewReferralDialog } from "./new-referral-dialog";

function Stepper({ status }: { status: string }) {
  const idx = STAGES.findIndex((s) => s.key === status);
  return (
    <ol className="flex items-center gap-1.5" aria-label="Etapele circuitului">
      {STAGES.map((s, i) => {
        const done = idx >= i;
        const Icon = s.icon;
        return (
          <li key={s.key} className="flex items-center gap-1.5">
            <span className={cn("flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.8125rem] font-medium", done ? (s.key === "scrisoare_primita" ? "bg-verde text-white" : "bg-ink text-white") : "bg-secondary text-muted-foreground")}>
              <Icon className="size-3.5" aria-hidden />{s.label}
            </span>
            {i < STAGES.length - 1 && <span aria-hidden className={cn("h-px w-5", idx > i ? "bg-ink" : "bg-border")} />}
          </li>
        );
      })}
    </ol>
  );
}

export function PatientFile({ initial }: { initial: PatientFileData }) {
  const { data, connected } = useLiveData<PatientFileData>(`/api/patients/${initial.patient.id}`, initial, {
    filter: (e) => !e.patientId || e.patientId === initial.patient.id,
  });
  const { patient: p } = data;
  const [newOpen, setNewOpen] = useState(false);
  const [note, setNote] = useState("");
  const [noteBusy, setNoteBusy] = useState(false);
  const addNote = async () => {
    if (note.trim().length < 2) return;
    setNoteBusy(true);
    await fetch(`/api/patients/${p.id}/notes`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: note, referralId: refs[0]?.id }) });
    setNote(""); setNoteBusy(false);
  };
  const refs = [...data.referrals].sort((a, b) => Number(["scrisoare_primita", "expirata", "blocata"].includes(a.status)) - Number(["scrisoare_primita", "expirata", "blocata"].includes(b.status)));

  return (
    <div className="flex min-h-screen flex-col">
      <div className="masthead">
        <AppHeader tone="dark" connected={connected} clockOffsetDays={data.clockOffsetDays} now={data.now} />
        <div className="mx-auto flex w-full max-w-[1500px] items-end justify-between gap-8 px-10 pb-7 pt-3">
          <div className="flex items-center gap-5">
            <div className="rounded-full bg-white/[0.07] p-1.5 ring-1 ring-white/15"><StageRing name={`${p.firstName} ${p.lastName}`} status={refs[0]?.status ?? "emisa"} level={refs[0]?.alert.level ?? "none"} size={78} /></div>
            <div>
              <Link href="/" className="mb-1.5 inline-flex items-center gap-1.5 text-sm font-medium text-[#8FE5DB] hover:underline"><ArrowLeft className="size-4" aria-hidden />Înapoi la panou</Link>
              <h1 className="font-heading text-[2.6rem] font-extrabold leading-none text-white" data-testid="patient-name">{p.firstName} {p.lastName}</h1>
              <p className="mt-2 text-white/65">{p.age} ani · {p.sex === "F" ? "femeie" : "bărbat"} · {p.city}</p>
            </div>
          </div>
          <div className="flex items-center gap-4 text-sm text-white/70">
            <button type="button" onClick={() => setNewOpen(true)} data-testid="new-referral" className="inline-flex items-center gap-2 rounded-xl bg-[#5FD0C4] px-4 py-2.5 font-semibold text-ink hover:bg-[#7ADBD0]"><Plus className="size-4" aria-hidden />Trimitere nouă</button>
            <span className="font-mono text-white/85" data-testid="cnp">{p.cnp}</span>
            <span className="rounded bg-[#F5C451] px-1.5 py-0.5 text-[0.7rem] font-bold text-[#3D2A00]" title="CNP sintetic cu cifră de control invalidă intenționat">SINTETIC</span>
          </div>
        </div>
      </div>
      <div className="mx-auto w-full max-w-[1500px] flex-1 px-10 py-6">
        <div className="grid grid-cols-[1fr_380px] gap-8">
          <main className="space-y-6">
            {refs.map((r) => (
              <section key={r.id} data-testid={`file-ref-${r.id}`} data-status={r.status} className={cn("rounded-2xl border bg-hartie p-6", r.alert.level === "rosu" ? "border-rosu/60" : "border-border")}>
                <header className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="flex items-center gap-3 text-2xl font-semibold text-ink">
                      <LoopMark progress={Math.max(0.25, STAGES.find((s) => s.key === r.status)?.progress ?? 0.25)} size={28} track className={r.status === "scrisoare_primita" ? "text-verde" : "text-bucla"} />
                      Trimitere · {r.specialty}
                      <PriorityChip priority={r.priority} />
                    </h2>
                    <p className="mt-1 text-ink/75">{r.reason}</p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <AlertBadge item={r} />
                    {(r.status === "emisa" || r.status === "programata") && <div className="flex gap-2"><SmsButton referralId={r.id} /><CallButton referralId={r.id} urgent={r.alert.level === "rosu"} /></div>}
                  </div>
                </header>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-y border-border py-3">
                  {["emisa", "programata", "efectuata", "scrisoare_primita"].includes(r.status) ? <Stepper status={r.status} /> : <span className="text-sm font-medium text-grafit">Stare: {STATUS_LABEL[r.status]}</span>}
                  <span className="text-sm text-muted-foreground">Emisă {fmtDate(r.issuedAt)} · valabilă până la {fmtDate(r.expiresAt)}</span>
                </div>
                <div className="mt-5">
                  <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Istoric complet</h3>
                  <Timeline events={r.events} />
                </div>
              </section>
            ))}
            {refs.length === 0 && <p className="text-muted-foreground">Nicio trimitere pentru acest pacient.</p>}
          </main>

          <aside className="space-y-5">
            <div className="rounded-2xl border border-border bg-hartie p-5">
              <div className="flex items-center justify-between">
                <div className="text-lg font-semibold text-ink">{p.age} ani · {p.sex === "F" ? "femeie" : "bărbat"}</div>
              </div>
              <dl className="mt-3 space-y-2 text-[0.9rem]">
                <div className="flex items-center gap-2 text-ink/80"><Phone className="size-4 text-muted-foreground" aria-hidden />{p.phone}</div>
                <div className="flex items-center gap-2 text-ink/80"><MapPin className="size-4 text-muted-foreground" aria-hidden />{p.city}</div>
              </dl>
            </div>
            <div className="rounded-2xl border border-border bg-hartie p-5" data-testid="notes-card">
              <h3 className="mb-2 flex items-center gap-2 font-semibold text-ink"><NotebookPen className="size-4 text-bucla" aria-hidden />Notă pentru fișă</h3>
              <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={800} placeholder="ex. Pacienta a sunat la cabinet, vine luni cu analizele." data-testid="note-input" className="w-full resize-none rounded-lg border border-input bg-background px-3 py-2 text-[0.92rem] outline-none focus-visible:ring-2 focus-visible:ring-ring" />
              <button type="button" onClick={addNote} disabled={noteBusy || note.trim().length < 2} data-testid="note-save" className="mt-2 rounded-lg bg-ink px-3.5 py-2 text-sm font-semibold text-white hover:bg-ink/90 disabled:opacity-50">Adaugă în istoric</button>
            </div>
            <div className="rounded-2xl border border-border bg-hartie p-5">
              <h3 className="mb-2 flex items-center gap-2 font-semibold text-ink"><Stethoscope className="size-4 text-bucla" aria-hidden />Afecțiuni cunoscute</h3>
              {p.conditions.length ? <ul className="list-inside list-disc text-[0.9rem] text-ink/80">{p.conditions.map((c) => <li key={c}>{c}</li>)}</ul> : <p className="text-sm text-muted-foreground">Fără afecțiuni cronice înregistrate.</p>}
            </div>
            <div className="rounded-2xl border border-border bg-hartie p-5">
              <h3 className="mb-2 flex items-center gap-2 font-semibold text-ink"><Pill className="size-4 text-bucla" aria-hidden />Medicație în cabinet</h3>
              {p.medications.length ? (
                <ul className="space-y-2 text-[0.9rem]">{p.medications.map((m) => <li key={m.name}><span className="font-medium text-ink">{m.name} {m.dose}</span><br /><span className="text-muted-foreground">{m.schedule}</span></li>)}</ul>
              ) : <p className="text-sm text-muted-foreground">Fără tratament cronic.</p>}
            </div>
          </aside>
        </div>
      </div>
      <NewReferralDialog open={newOpen} onClose={() => setNewOpen(false)} defaultPatientId={p.id} />
    </div>
  );
}
