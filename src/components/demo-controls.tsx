"use client";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useLiveEvents } from "@/lib/use-live";
import { Check, ListChecks, CalendarPlus, FileCode2, Headphones, Phone, Presentation, RotateCcw, ShieldAlert, ShieldCheck, X } from "lucide-react";
import { cn } from "@/lib/utils";

type DemoState = { clockOffsetDays: number; now: string; fhir: boolean };
type CallModeState = { requested: "telefon" | "browser" | "simulat"; effective: { mode: string; reason?: string } };

function isTyping(t: EventTarget | null) {
  const el = t as HTMLElement | null;
  return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);
}

/** Panoul ascuns (tasta D) și modul prezentare (tasta P). Montat global în layout. */
export function DemoControls() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [presentation, setPresentation] = useState(false);
  const [pill, setPill] = useState(false);
  const [steps, setSteps] = useState<boolean[]>([false, false, false, false]);
  const [state, setState] = useState<DemoState | null>(null);
  const [callMode, setCallMode] = useState<CallModeState | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setState(await (await fetch("/api/demo/state", { cache: "no-store" })).json());
      setCallMode(await (await fetch("/api/calls", { cache: "no-store" })).json());
    } catch { /* offline */ }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- citim preferința din localStorage doar pe client
    setPresentation(localStorage.getItem("cinc-prezentare") === "1");
  }, []);
  useEffect(() => {
    document.documentElement.dataset.prezentare = presentation ? "1" : "0";
    localStorage.setItem("cinc-prezentare", presentation ? "1" : "0");
  }, [presentation]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "d" || e.key === "D") { setOpen((o) => !o); }
      if (e.key === "p" || e.key === "P") { setPresentation((p) => !p); setPill(true); setTimeout(() => setPill(false), 2600); }
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- reîncarcăm starea demo la deschiderea panoului
  useEffect(() => { if (open) void refresh(); }, [open, refresh]);
  useLiveEvents((e) => {
    if (e.kind === "demo.reset") setSteps([false, false, false, false]);
    if (e.kind === "circuit.closed") setSteps([true, true, true, true]);
  });

  const run = async (label: string, url: string, body?: unknown, doneNote?: (j: Record<string, unknown>) => string, method = "POST") => {
    setBusy(label); setNote(null);
    try {
      const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
      const json = await res.json();
      setNote(res.ok ? (doneNote ? doneNote(json) : "Gata.") : `Eroare: ${json.error ?? res.status}`);
    } catch (e) { setNote(`Eroare: ${(e as Error).message}`); }
    setBusy(null);
    void refresh();
  };

  return (
    <>
      {presentation && pill && (
        <div className="pointer-events-none fixed bottom-3 left-3 z-40 flex items-center gap-1.5 rounded-full bg-ink/85 px-3 py-1 text-xs font-medium text-white" data-secondary-keep>
          <Presentation className="size-3.5" aria-hidden /> Mod prezentare · P pentru ieșire
        </div>
      )}
      <AnimatePresence>
        {open && (
          <motion.aside
            role="dialog" aria-label="Panou demo" data-testid="demo-panel"
            initial={{ opacity: 0, y: 24, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 16 }}
            transition={{ type: "spring", stiffness: 420, damping: 34 }}
            className="fixed bottom-5 right-5 z-50 w-[380px] rounded-2xl bg-ink p-5 text-white shadow-2xl ring-1 ring-white/10"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-heading text-lg font-bold">Panou demo</h2>
              <button type="button" onClick={() => setOpen(false)} aria-label="Închide panoul demo" className="rounded-md p-1 text-white/70 hover:bg-white/10 hover:text-white"><X className="size-5" /></button>
            </div>

            <div className="max-h-[78vh] space-y-4 overflow-y-auto pr-1">
              <div className="rounded-xl bg-white/[0.07] p-3" data-testid="guided">
                <div className="mb-2 flex items-center gap-1.5 text-sm font-semibold"><ListChecks className="size-4" aria-hidden />Scenariu ghidat (dna Ionescu)</div>
                {([
                  ["Ziua +14: alerta roșie", async () => { await fetch("/api/demo/clock", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ addDays: 14 }) }); }],
                  ["Sună pacientul (agentul AI)", async () => { await fetch("/api/calls", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ referralId: "r-001" }) }); setOpen(false); }],
                  ["Ziua +21 și mesajele HL7", async () => {
                    await fetch("/api/demo/clock", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ addDays: 7 }) });
                    const j = await (await fetch("/api/demo/hl7", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ referralId: "r-001" }) })).json();
                    if (j.letterId) { setOpen(false); router.push(`/hl7/${j.letterId}`); }
                  }],
                  ["Medicul validează (pe ecranul HL7)", null],
                ] as const).map(([label, fn], i) => {
                  const next = steps.findIndex((x) => !x) === i;
                  return (
                    <div key={label} className="flex items-center gap-2 py-1">
                      <span className={cn("grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold", steps[i] ? "bg-[#5FD0C4] text-ink" : next ? "bg-white text-ink" : "bg-white/15 text-white/70")}>{steps[i] ? <Check className="size-3.5" aria-hidden /> : i + 1}</span>
                      <span className={cn("flex-1 text-sm", steps[i] && "text-white/55 line-through")}>{label}</span>
                      {fn && (
                        <button type="button" disabled={!!busy || steps[i]} data-testid={`guided-${i + 1}`}
                          onClick={async () => { setBusy(`g${i}`); try { await fn(); setSteps((s) => s.map((x, k) => (k === i ? true : x))); } finally { setBusy(null); void refresh(); } }}
                          className={cn("rounded-md px-2.5 py-1 text-xs font-semibold transition-colors disabled:opacity-40", next ? "bg-[#5FD0C4] text-ink hover:bg-[#7ADBD0]" : "bg-white/10 hover:bg-white/20")}>Execută</button>
                      )}
                    </div>
                  );
                })}
              </div>
              <div>
                <div className="mb-2 flex items-baseline justify-between text-sm">
                  <span className="flex items-center gap-1.5 font-medium"><CalendarPlus className="size-4" aria-hidden />Ceas demo</span>
                  <span className="text-white/70" data-testid="demo-clock-label">{state ? (state.clockOffsetDays === 0 ? "azi" : `ziua +${state.clockOffsetDays}`) : "…"}</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[1, 7, 14].map((d) => (
                    <PanelButton key={d} testId={`clock-plus-${d}`} disabled={!!busy} onClick={() => run(`clock${d}`, "/api/demo/clock", { addDays: d }, (j) => `Ceas: ziua +${j.offsetDays}`)}>+{d} {d === 1 ? "zi" : "zile"}</PanelButton>
                  ))}
                </div>
              </div>

              <PanelButton testId="demo-hl7" icon={FileCode2} disabled={!!busy}
                onClick={async () => {
                  setBusy("hl7"); setNote(null);
                  try {
                    const res = await fetch("/api/demo/hl7", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ referralId: "r-001" }) });
                    const j = await res.json();
                    if (res.ok) { setNote("Mesaje HL7 primite (ADT^A03 + MDM^T02)"); setOpen(false); router.push(`/hl7/${j.letterId}`); } else setNote(`Eroare: ${j.error}`);
                  } catch (e) { setNote(`Eroare: ${(e as Error).message}`); }
                  setBusy(null);
                }}>Trimite mesajul HL7 de externare</PanelButton>
              <div>
                <div className="mb-2 flex items-baseline justify-between text-sm">
                  <span className="flex items-center gap-1.5 font-medium"><Headphones className="size-4" aria-hidden />Apel „Sună pacientul”</span>
                  <span className="text-white/70" data-testid="call-mode-effective">{callMode ? `efectiv: ${callMode.effective.mode}` : "…"}</span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  {(["telefon", "browser", "simulat"] as const).map((m) => (
                    <PanelButton key={m} testId={`call-mode-${m}`} active={callMode?.requested === m} disabled={!!busy}
                      onClick={() => run(`mode-${m}`, "/api/calls", { mode: m }, () => `Mod apel: ${m}`, "PUT")}>
                      {m === "telefon" ? "Telefon" : m === "browser" ? "Fallback browser" : "Simulat"}
                    </PanelButton>
                  ))}
                </div>
                {callMode?.effective.reason && <p className="mt-1.5 text-xs text-white/55">{callMode.effective.reason}</p>}
                <div className="mt-2" />
                <PanelButton testId="demo-call-symptoms" icon={Phone} disabled={!!busy}
                  onClick={() => run("symptoms", "/api/calls", { referralId: "r-001", mode: "simulat", scenario: "escaladare" }, () => "Apel simulat: simptome noi → medic")}>
                  Simulează apel cu simptome noi
                </PanelButton>
                <div className="mt-2" />
                <PanelButton testId="demo-call-noanswer" icon={Phone} disabled={!!busy}
                  onClick={() => run("noanswer", "/api/calls", { referralId: "r-001", mode: "simulat", scenario: "fara_raspuns" }, () => "Apel simulat: pacientul nu răspunde → SMS")}>
                  Simulează: pacientul nu răspunde (SMS)
                </PanelButton>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <PanelButton testId="demo-tamper" icon={ShieldAlert} disabled={!!busy} onClick={() => run("tamper", "/api/demo/tamper", undefined, (j) => `Intrarea #${j.seq} alterată (simulare) — verificați jurnalul`)}>Alterează jurnalul</PanelButton>
                <PanelButton testId="demo-untamper" icon={ShieldCheck} disabled={!!busy} onClick={() => run("untamper", "/api/demo/tamper", undefined, () => "Intrarea restabilită", "DELETE")}>Restabilește</PanelButton>
              </div>
              <PanelButton testId="demo-reset" icon={RotateCcw} tone="danger" disabled={!!busy} onClick={() => run("reset", "/api/demo/reset", undefined, (j) => `Resetat în ${j.ms} ms`)}>Reset demo</PanelButton>
            </div>

            <div className="mt-4 flex items-center justify-between text-xs text-white/60">
              <span>{busy ? "Se execută…" : note ?? "D — închide · P — mod prezentare"}</span>
              {state && <span className={cn("rounded px-1.5 py-0.5", state.fhir ? "bg-white/10" : "bg-galben-soft text-galben")}>FHIR {state.fhir ? "ok" : "oprit"}</span>}
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
    </>
  );
}

function PanelButton({ children, onClick, disabled, icon: Icon, tone, testId, active }: {
  children: React.ReactNode; onClick?: () => void; disabled?: boolean; icon?: React.ComponentType<{ className?: string }>; tone?: "danger"; testId?: string; active?: boolean;
}) {
  return (
    <button
      type="button" onClick={onClick} disabled={disabled} data-testid={testId}
      className={cn(
        "flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40",
        tone === "danger" ? "bg-rosu/90 text-white hover:bg-rosu" : active ? "bg-[#5FD0C4] text-ink" : "bg-white/10 text-white hover:bg-white/20",
      )}
    >
      {Icon && <Icon className="size-4" />}{children}
    </button>
  );
}
