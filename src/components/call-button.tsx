"use client";
import { useState } from "react";
import { Loader2, MessageSquare, Phone } from "lucide-react";
import { cn } from "@/lib/utils";

export const CALL_EVENT = "cinc:call";

export function CallButton({ referralId, urgent, className }: { referralId: string; urgent?: boolean; className?: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      data-testid={`call-${referralId}`}
      disabled={busy}
      onClick={async (e) => {
        e.preventDefault(); e.stopPropagation();
        setBusy(true);
        try {
          const res = await fetch("/api/calls", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ referralId }) });
          const json = await res.json();
          if (json.call?.id) window.dispatchEvent(new CustomEvent(CALL_EVENT, { detail: { callId: json.call.id } }));
        } finally { setBusy(false); }
      }}
      className={cn(
        "relative z-10 inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors disabled:opacity-60",
        urgent ? "bg-rosu text-white hover:bg-rosu/90" : "bg-ink text-white hover:bg-ink/90",
        className,
      )}
    >
      {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Phone className="size-4" aria-hidden />}
      Sună pacientul
    </button>
  );
}

export function SmsButton({ referralId, className }: { referralId: string; className?: string }) {
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle");
  return (
    <button
      type="button" data-testid={`sms-${referralId}`} disabled={state === "busy"}
      onClick={async (e) => {
        e.preventDefault(); e.stopPropagation(); setState("busy");
        await fetch(`/api/referrals/${referralId}/sms`, { method: "POST" });
        setState("sent"); setTimeout(() => setState("idle"), 2500);
      }}
      className={cn("relative z-10 inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-border bg-background px-3.5 py-2 text-sm font-semibold text-ink transition-colors hover:bg-secondary disabled:opacity-60", className)}
    >
      <MessageSquare className="size-4" aria-hidden />{state === "sent" ? "SMS trimis" : "Trimite SMS"}
    </button>
  );
}
