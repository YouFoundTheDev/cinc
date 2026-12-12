"use client";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, LogIn, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

export function LoginForm({ devDefaults }: { devDefaults: boolean }) {
  const router = useRouter();
  const next = useSearchParams().get("next") ?? "/";
  const [username, setUsername] = useState("medic");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setError(null);
    const res = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username, password }) });
    if (res.ok) { router.replace(next.startsWith("/") && !next.startsWith("//") ? next : "/"); router.refresh(); return; }
    setError((await res.json()).error ?? "Autentificare eșuată"); setBusy(false);
  };

  return (
    <form onSubmit={submit} className="w-full max-w-sm" data-testid="login-form">
      <h1 className="font-heading text-3xl font-bold text-ink">Autentificare</h1>
      <p className="mt-1 text-muted-foreground">Cabinet Medicină de Familie Dr. Dumitrescu</p>
      <fieldset className="mt-7">
        <legend className="mb-2 text-sm font-medium text-ink">Rol</legend>
        <div className="grid grid-cols-2 gap-2">
          {[["medic", "Medic"], ["asistent", "Asistent(ă)"]].map(([v, l]) => (
            <label key={v} className={cn("cursor-pointer rounded-lg border px-4 py-2.5 text-center font-medium transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring", username === v ? "border-bucla bg-accent text-ink" : "border-border bg-hartie text-ink/70 hover:bg-secondary")}>
              <input type="radio" name="rol" value={v} checked={username === v} onChange={() => setUsername(v)} className="sr-only" />{l}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="mt-5 block text-sm font-medium text-ink" htmlFor="parola">Parolă</label>
      <input id="parola" type="password" autoComplete="current-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} data-testid="login-password" className="mt-1.5 w-full rounded-lg border border-input bg-hartie px-3.5 py-2.5 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring" />
      {error && <p className="mt-3 text-sm font-medium text-rosu" role="alert" data-testid="login-error">{error}</p>}
      <button type="submit" disabled={busy || !password} data-testid="login-submit" className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-bucla px-4 py-3 text-base font-semibold text-white transition-colors hover:bg-bucla/90 disabled:opacity-50">
        {busy ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <LogIn className="size-5" aria-hidden />}Intră în CINC
      </button>
      <p className="mt-5 flex items-start gap-2 text-xs text-muted-foreground"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-bucla" aria-hidden />Fiecare deschidere de fișă, apel, mesaj HL7 și validare este înregistrată în jurnalul de audit.</p>
      {devDefaults && <p className="mt-3 rounded-lg bg-galben-soft px-3 py-2 text-xs text-galben">Parole implicite de dezvoltare (setați DEMO_MEDIC_PASSWORD / DEMO_ASISTENT_PASSWORD în .env): <b>medic-demo</b> · <b>asistent-demo</b></p>}
    </form>
  );
}
