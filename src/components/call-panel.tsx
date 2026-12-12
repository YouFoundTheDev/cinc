"use client";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Bot, Loader2, MessageSquare, Phone, PhoneOff, Radio, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLiveData, useLiveEvents } from "@/lib/use-live";
import { fmtTime } from "@/lib/format";
import type { schema } from "@/lib/db";
import { ICONS } from "./timeline";
import { Waveform, type Speaker } from "./waveform";
import { CALL_EVENT } from "./call-button";

type CallData = {
  call: typeof schema.calls.$inferSelect;
  events: (typeof schema.events.$inferSelect)[];
  patientName: string;
  patientId: string;
  specialty: string;
  referralStatus: string;
};

const MODE_LABEL = { telefon: "Telefon (Twilio)", browser: "Browser (microfon)", simulat: "Simulat" } as const;

/** Montat global: se deschide singur când pornește un apel, pe orice pagină. */
export function CallPanelHost() {
  const [callId, setCallId] = useState<string | null>(null);
  useEffect(() => {
    const h = (e: Event) => setCallId((e as CustomEvent).detail.callId);
    window.addEventListener(CALL_EVENT, h);
    return () => window.removeEventListener(CALL_EVENT, h);
  }, []);
  useLiveEvents((e) => {
    if (e.kind === "call.updated" && e.data?.status === "initiat" && typeof e.data.callId === "string") setCallId(e.data.callId);
  });
  return (
    <AnimatePresence>
      {callId && <CallPanel key={callId} callId={callId} onClose={() => setCallId(null)} />}
    </AnimatePresence>
  );
}

function useElapsed(active: boolean) {
  const [secs, setSecs] = useState(0);
  useEffect(() => {
    if (!active) return;
    const t0 = Date.now() - secs * 1000;
    const i = setInterval(() => setSecs(Math.floor((Date.now() - t0) / 1000)), 500);
    return () => clearInterval(i);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);
  return `${String(Math.floor(secs / 60)).padStart(2, "0")}:${String(secs % 60).padStart(2, "0")}`;
}

function CallPanel({ callId, onClose }: { callId: string; onClose: () => void }) {
  const { data } = useLiveData<CallData | null>(`/api/calls/${callId}`, null, {
    filter: (e) => e.kind === "call.updated" || e.kind === "event.added" || e.kind === "referral.changed",
  });
  const call = data?.call;
  const status = call?.status ?? "initiat";
  const active = status === "initiat" || status === "in_curs";
  const elapsed = useElapsed(status === "in_curs");
  const [speaking, setSpeaking] = useState<"agent" | "pacient" | null>(null);
  const [browserError, setBrowserError] = useState<string | null>(null);
  const [smsSent, setSmsSent] = useState(false);
  const lastLen = useRef(0);
  const transcriptRef = useRef<HTMLDivElement>(null);
  const convRef = useRef<{ endSession: () => Promise<void> } | null>(null);
  const browserStarted = useRef(false);

  // cine vorbește: ultima replică nouă, timp de ~3 s
  useEffect(() => {
    const t = call?.transcript ?? [];
    if (t.length > lastLen.current) {
      setSpeaking(t[t.length - 1].role);
      const h = setTimeout(() => setSpeaking(null), 3200);
      lastLen.current = t.length;
      transcriptRef.current?.scrollTo({ top: 1e6, behavior: "smooth" });
      return () => clearTimeout(h);
    }
  }, [call?.transcript]);

  // fallback browser: sesiune ElevenLabs cu microfonul laptopului
  useEffect(() => {
    if (!call || call.mode !== "browser" || call.status !== "initiat" || browserStarted.current) return;
    browserStarted.current = true;
    void (async () => {
      try {
        const s = await fetch(`/api/calls/${callId}/session`).then((r) => r.json());
        if (!s.signedUrl) throw new Error(s.error ?? "Sesiune indisponibilă");
        const { Conversation } = await import("@elevenlabs/client");
        const post = (body: unknown) => fetch(`/api/calls/${callId}/transcript`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
        const conv = await Conversation.startSession({
          signedUrl: s.signedUrl,
          dynamicVariables: s.dynamicVariables,
          onConnect: ({ conversationId }) => { void post({ conversationId, connected: true }); },
          onMessage: (m) => { void post({ lines: [{ role: m.source === "user" ? "pacient" : "agent", text: m.message }] }); },
          onModeChange: ({ mode }) => setSpeaking(mode === "speaking" ? "agent" : null),
          onDisconnect: () => { void fetch(`/api/calls/${callId}/end`, { method: "POST" }); },
          onError: (m) => setBrowserError(String(m)),
        });
        convRef.current = conv;
      } catch (e) {
        setBrowserError((e as Error).message);
      }
    })();
  }, [call, callId]);

  const speaker: Speaker = status === "initiat" ? "ringing" : !active ? "idle" : speaking ?? "idle";
  const hangUp = async () => {
    await convRef.current?.endSession().catch(() => {});
    await fetch(`/api/calls/${callId}/end`, { method: "POST" });
  };
  const statusLabel = { initiat: "Sună…", in_curs: "În convorbire", incheiat: "Apel încheiat", fara_raspuns: "Nu a răspuns", esuat: "Apel eșuat" }[status];

  return (
    <motion.aside
      role="dialog" aria-label="Apel în curs" data-testid="call-panel" data-status={status}
      initial={{ x: 560, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 560, opacity: 0 }}
      transition={{ type: "spring", stiffness: 300, damping: 32 }}
      className="fixed inset-y-0 right-0 z-40 flex w-[560px] flex-col bg-[#0C2229] text-white shadow-2xl ring-1 ring-white/10"
    >
      <header className="flex items-start justify-between gap-4 px-7 pt-6">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-sm text-white/70">
            <Radio className="size-4" aria-hidden />{active ? "Apel în curs" : "Apel"} · {call ? MODE_LABEL[call.mode] : "…"}
          </div>
          <h2 className="mt-1 truncate font-heading text-[1.9rem] font-bold leading-tight" data-testid="call-patient">{data?.patientName ?? "…"}</h2>
          <p className="text-white/70">Trimitere la {data?.specialty?.toLowerCase() ?? "…"}</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Închide panoul de apel" className="rounded-md p-1.5 text-white/60 hover:bg-white/10 hover:text-white"><X className="size-5" /></button>
      </header>

      <div className="px-7 pt-5">
        <div className="relative overflow-hidden rounded-2xl bg-black/25 px-4 py-5 ring-1 ring-white/10">
          {status === "initiat" && (
            <div className="pointer-events-none absolute inset-0 grid place-items-center" aria-hidden>
              <span className="inel-apel absolute size-16 rounded-full border border-[#5FD0C4]/60" />
              <span className="inel-apel absolute size-16 rounded-full border border-[#5FD0C4]/60 [animation-delay:700ms]" />
            </div>
          )}
          <Waveform speaker={speaker} />
          <div className="mt-3 flex items-center justify-between text-sm">
            <span className={cn("inline-flex items-center gap-2 rounded-full px-3 py-1 font-medium", active ? "bg-[#5FD0C4]/15 text-[#8FE5DB]" : status === "incheiat" ? "bg-verde/25 text-[#9FE0BC]" : "bg-rosu/25 text-[#FFB4AC]")} data-testid="call-status">
              {active ? <Phone className="size-4 animate-pulse" aria-hidden /> : <PhoneOff className="size-4" aria-hidden />}{statusLabel}
            </span>
            <span className="font-mono text-white/70" aria-label="Durata apelului">{status === "in_curs" || !active ? elapsed : "—"}</span>
          </div>
        </div>
        {browserError && <p className="mt-3 rounded-lg bg-galben-soft px-3 py-2 text-sm text-galben" role="alert">Fallback browser: {browserError}. Folosiți „Apel simulat” din panoul demo (tasta D).</p>}
      </div>

      <section className="mt-5 min-h-0 flex-1 overflow-y-auto px-7" ref={transcriptRef} aria-label="Evenimente și transcript">
        {call?.summary && (
          <div className="mb-5 rounded-xl bg-verde/15 p-4 ring-1 ring-verde/30" data-testid="call-summary">
            <div className="mb-1 text-sm font-semibold text-[#9FE0BC]">Rezumat salvat în fișa pacientului</div>
            <p className="text-[0.95rem] leading-snug">{call.summary}</p>
          </div>
        )}
        <h3 className="mb-2 text-sm font-semibold text-white/60">Ce face agentul, acum</h3>
        <ol className="mb-5 space-y-2" data-testid="call-events">
          <AnimatePresence initial={false}>
            {(data?.events ?? []).filter((e) => !["apel_initiat", "apel_incheiat"].includes(e.type)).map((e) => {
              const m = ICONS[e.type] ?? ICONS.nota;
              const Icon = m.icon;
              return (
                <motion.li key={e.id} layout initial={{ opacity: 0, y: 10, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} className="flex gap-3 rounded-xl bg-white/[0.06] p-3 ring-1 ring-white/10" data-testid="call-event" data-type={e.type}>
                  <span className={cn("grid size-8 shrink-0 place-items-center rounded-full", m.tone)}><Icon className="size-4" aria-hidden /></span>
                  <div className="min-w-0 text-sm">
                    <div className="font-medium">{e.title}</div>
                    {e.detail && <div className="mt-0.5 text-white/65">{e.detail}</div>}
                  </div>
                </motion.li>
              );
            })}
          </AnimatePresence>
          {active && (data?.events ?? []).length <= 1 && <li className="text-sm text-white/50">Agentul urmează să apeleze unealtele (caută locuri, programează, notează bariera)…</li>}
        </ol>

        <h3 className="mb-2 text-sm font-semibold text-white/60">Transcript</h3>
        <div className="space-y-2.5 pb-4" data-testid="call-transcript">
          {(call?.transcript ?? []).map((l, i) => (
            <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={cn("flex", l.role === "agent" ? "justify-start" : "justify-end")}>
              <div className={cn("max-w-[86%] rounded-2xl px-4 py-2.5 text-[0.95rem] leading-snug", l.role === "agent" ? "rounded-tl-sm bg-[#12414A] text-white" : "rounded-tr-sm bg-white text-ink")}>
                <div className={cn("mb-0.5 flex items-center gap-1 text-xs font-semibold", l.role === "agent" ? "text-[#8FE5DB]" : "text-muted-foreground")}>
                  {l.role === "agent" ? <><Bot className="size-3" aria-hidden />Asistent AI</> : "Pacient"}
                </div>
                {l.text}
              </div>
            </motion.div>
          ))}
          {(call?.transcript ?? []).length === 0 && (
            <p className="text-sm text-white/50">{call?.mode === "telefon" ? "Transcriptul apare imediat după apel (și live, dacă platforma îl pune la dispoziție)." : active ? "Se așteaptă prima replică…" : "Nu există transcript."}</p>
          )}
        </div>
      </section>

      <footer className="flex items-center justify-between gap-3 border-t border-white/10 px-7 py-4">
        <span className="text-xs text-white/50">{data?.call.startedAt ? `Pornit ${fmtTime(data.call.startedAt)}` : ""}</span>
        <div className="flex gap-2">
          {status === "fara_raspuns" && !smsSent && (
            <button type="button" onClick={async () => { setSmsSent(true); await fetch(`/api/calls/${callId}/sms`, { method: "POST" }); }} className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-3.5 py-2 text-sm font-medium hover:bg-white/20"><MessageSquare className="size-4" aria-hidden />Trimite SMS</button>
          )}
          {active && call?.mode === "telefon" ? (
            // apelul telefonic real nu se poate „închide” din aplicație (ar marca „nu a răspuns” în timp ce convorbirea continuă) — doar ascundem panoul
            <button type="button" onClick={onClose} data-testid="call-hide" className="rounded-lg bg-white/10 px-3.5 py-2 text-sm font-medium hover:bg-white/20">Ascunde panoul (apelul continuă)</button>
          ) : active ? (
            <button type="button" onClick={hangUp} data-testid="call-hangup" className="inline-flex items-center gap-2 rounded-lg bg-rosu px-3.5 py-2 text-sm font-semibold hover:bg-rosu/90">{status === "initiat" && call?.mode === "telefon" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <PhoneOff className="size-4" aria-hidden />}Închide apelul</button>
          ) : (
            <button type="button" onClick={onClose} className="rounded-lg bg-white/10 px-3.5 py-2 text-sm font-medium hover:bg-white/20">Închide panoul</button>
          )}
        </div>
      </footer>
    </motion.aside>
  );
}
