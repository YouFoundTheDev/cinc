"use client";
import { useEffect, useMemo, useState } from "react";
import { Check, Loader2, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { SPECIALTIES } from "@/lib/seed/data";
import type { PatientRow } from "@/app/api/patients/route";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

const PRIORITIES = [
  { v: "normala", label: "Normală", hint: "programare obișnuită" },
  { v: "urgenta", label: "Urgentă", hint: "alertă roșie după 7 zile" },
  { v: "oncologica", label: "Oncologică", hint: "alertă roșie după 7 zile" },
] as const;

/** Formular „Trimitere nouă”: emite biletul (valabil 30 de zile) și apare imediat pe panou. */
export function NewReferralDialog({ open, onClose, defaultPatientId, onCreated }: { open: boolean; onClose: () => void; defaultPatientId?: string; onCreated?: (id: string) => void }) {
  const [patients, setPatients] = useState<PatientRow[]>([]);
  const [q, setQ] = useState("");
  const [patientId, setPatientId] = useState<string | undefined>(defaultPatientId);
  const [specialty, setSpecialty] = useState<string>(SPECIALTIES[0]);
  const [priority, setPriority] = useState<(typeof PRIORITIES)[number]["v"]>("normala");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    fetch("/api/patients").then((r) => r.json()).then((j) => setPatients(j.patients)).catch(() => {});
  }, [open]);
  /* eslint-disable react-hooks/set-state-in-effect -- resetăm formularul la fiecare deschidere */
  useEffect(() => { if (open) { setPatientId(defaultPatientId); setQ(""); setReason(""); setError(null); setPriority("normala"); } }, [open, defaultPatientId]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return patients.filter((p) => !t || p.name.toLowerCase().includes(t)).slice(0, 6);
  }, [patients, q]);
  const chosen = patients.find((p) => p.id === patientId);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientId) { setError("Alege pacientul"); return; }
    setBusy(true); setError(null);
    const res = await fetch("/api/referrals", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ patientId, specialty, priority, reason }) });
    const j = await res.json();
    setBusy(false);
    if (!res.ok) { setError(j.error ?? "Nu s-a putut emite trimiterea"); return; }
    onCreated?.(j.id);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="w-[min(760px,94vw)] max-w-none gap-0 p-0 sm:max-w-none" data-testid="new-referral-dialog">
        <form onSubmit={submit}>
          <div className="space-y-5 px-8 pb-5 pt-7">
            <div>
              <DialogTitle className="font-heading text-[1.6rem] font-bold text-ink">Trimitere nouă</DialogTitle>
              <DialogDescription className="mt-1">Biletul este valabil 30 de zile și apare imediat pe panou, în coloana „Emisă”.</DialogDescription>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-ink" htmlFor="nr-pacient">Pacient</label>
              {chosen ? (
                <div className="flex items-center justify-between rounded-lg border border-bucla/40 bg-accent/60 px-4 py-2.5">
                  <span className="font-medium text-ink">{chosen.name} <span className="text-muted-foreground">· {chosen.age} ani · {chosen.city}</span></span>
                  {!defaultPatientId && <button type="button" onClick={() => setPatientId(undefined)} className="text-sm font-medium text-bucla hover:underline">Schimbă</button>}
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-2 rounded-lg border border-input px-3 focus-within:ring-2 focus-within:ring-ring">
                    <Search className="size-4 text-muted-foreground" aria-hidden />
                    <input id="nr-pacient" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Caută pacient după nume…" data-testid="nr-search" className="w-full bg-transparent py-2.5 outline-none" autoComplete="off" />
                  </div>
                  <ul className="mt-2 divide-y divide-border rounded-lg border border-border" data-testid="nr-results">
                    {shown.map((p) => (
                      <li key={p.id}><button type="button" onClick={() => setPatientId(p.id)} data-testid={`nr-pick-${p.id}`} className="flex w-full items-center justify-between px-4 py-2 text-left hover:bg-secondary/60"><span className="font-medium text-ink">{p.name}</span><span className="text-sm text-muted-foreground">{p.age} ani · {p.city}</span></button></li>
                    ))}
                    {shown.length === 0 && <li className="px-4 py-3 text-sm text-muted-foreground">Niciun pacient găsit.</li>}
                  </ul>
                </>
              )}
            </div>

            <div className="grid grid-cols-2 gap-5">
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-ink" htmlFor="nr-spec">Specialitate</label>
                <select id="nr-spec" value={specialty} onChange={(e) => setSpecialty(e.target.value)} data-testid="nr-specialty" className="w-full rounded-lg border border-input bg-background px-3 py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  {SPECIALTIES.map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
              <fieldset>
                <legend className="mb-1.5 text-sm font-semibold text-ink">Prioritate</legend>
                <div className="grid grid-cols-3 gap-2">
                  {PRIORITIES.map((p) => (
                    <label key={p.v} title={p.hint} className={cn("cursor-pointer rounded-lg border px-2 py-2.5 text-center text-sm font-medium has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring", priority === p.v ? "border-bucla bg-accent text-ink" : "border-border text-ink/70 hover:bg-secondary")}>
                      <input type="radio" name="prio" value={p.v} checked={priority === p.v} onChange={() => setPriority(p.v)} className="sr-only" data-testid={`nr-prio-${p.v}`} />{p.label}
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-ink" htmlFor="nr-motiv">Motivul trimiterii</label>
              <textarea id="nr-motiv" value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={300} data-testid="nr-reason" placeholder="ex. Test FIT pozitiv, colonoscopie diagnostică" className="w-full resize-none rounded-lg border border-input bg-background px-3 py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-ring" />
            </div>
            {error && <p className="text-sm font-medium text-rosu" role="alert" data-testid="nr-error">{error}</p>}
          </div>
          <div className="flex justify-end gap-3 border-t border-border bg-secondary/50 px-8 py-4">
            <button type="button" onClick={onClose} className="rounded-lg px-4 py-2.5 font-medium text-ink/70 hover:bg-secondary">Anulează</button>
            <button type="submit" disabled={busy} data-testid="nr-submit" className="inline-flex items-center gap-2 rounded-lg bg-bucla px-5 py-2.5 font-semibold text-white hover:bg-bucla/90 disabled:opacity-60">
              {busy ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Check className="size-5" aria-hidden />}Emite trimiterea
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
