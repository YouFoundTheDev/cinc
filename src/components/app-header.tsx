"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { FileCode2, LayoutDashboard, LogOut, Phone, ScrollText, Users, FileText } from "lucide-react";
import { Wordmark } from "./loop-mark";
import { LiveDot } from "./live-dot";
import { ClockChip } from "./clock-chip";
import { useSessionUser } from "./session-context";

const initials = (n: string) => n.replace(/^(Dr\.|As\.)\s*/, "").split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();

export function AppHeader({ connected, clockOffsetDays, now, tone = "light" }: { connected: boolean; clockOffsetDays: number; now: string; tone?: "light" | "dark" }) {
  const dark = tone === "dark";
  const user = useSessionUser();
  const router = useRouter();
  const path = usePathname();
  const NAV = [
    { href: "/", label: "Panou", icon: LayoutDashboard, match: (p: string) => p === "/" },
    { href: "/trimiteri", label: "Trimiteri", icon: FileText, match: (p: string) => p.startsWith("/trimiteri") },
    { href: "/pacienti", label: "Pacienți", icon: Users, match: (p: string) => p.startsWith("/pacienti") || p.startsWith("/pacient/") },
    { href: "/apeluri", label: "Apeluri", icon: Phone, match: (p: string) => p.startsWith("/apeluri") },
    { href: "/hl7", label: "Mesaje HL7", icon: FileCode2, match: (p: string) => p.startsWith("/hl7") },
    ...(user?.role === "medic" ? [{ href: "/audit", label: "Jurnal de audit", icon: ScrollText, match: (p: string) => p.startsWith("/audit") }] : []),
  ];
  return (
    <header className={dark ? "flex h-[72px] shrink-0 items-center justify-between px-10 text-white" : "flex h-[76px] shrink-0 items-center justify-between border-b border-border bg-hartie px-10"} data-secondary-keep>
      <Link href="/" aria-label="CINC — pagina principală"><Wordmark tagline dark={dark} /></Link>
      <nav aria-label="Navigare principală" className="flex items-center gap-1" data-secondary data-testid="main-nav">
        {NAV.map((n) => {
          const Icon = n.icon; const on = n.match(path);
          return (
            <Link key={n.href} href={n.href} aria-current={on ? "page" : undefined}
              className={dark
                ? `inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[0.95rem] font-medium transition-colors ${on ? "bg-white/14 text-white" : "text-white/65 hover:bg-white/8 hover:text-white"}`
                : `inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[0.95rem] font-medium transition-colors ${on ? "bg-secondary text-ink" : "text-ink/65 hover:bg-secondary hover:text-ink"}`}>
              <Icon className="size-4" aria-hidden />{n.label}
            </Link>
          );
        })}
      </nav>
      <div className="flex items-center gap-5">
        <ClockChip offsetDays={clockOffsetDays} now={now} dark={dark} />
        <LiveDot connected={connected} dark={dark} />
        {user && (
          <div className={dark ? "flex items-center gap-3 border-l border-white/15 pl-5" : "flex items-center gap-3 border-l border-border pl-5"} data-testid="user-chip">
            <div className="text-right leading-tight">
              <div className={dark ? "text-sm font-medium text-white" : "text-sm font-medium text-ink"}>{user.name}</div>
              <div className={dark ? "text-xs text-white/60" : "text-xs text-muted-foreground"} data-testid="user-role">{user.role === "medic" ? "medic de familie" : "asistentă medicală"}</div>
            </div>
            <div aria-hidden className={dark ? "grid size-10 place-items-center rounded-full bg-[#5FD0C4] font-heading text-sm font-bold text-ink" : "grid size-10 place-items-center rounded-full bg-ink font-heading text-sm font-bold text-white"}>{initials(user.name)}</div>
            <button type="button" aria-label="Deconectare" title="Deconectare" data-testid="logout" data-secondary onClick={async () => { await fetch("/api/auth/logout", { method: "POST" }); router.replace("/login"); router.refresh(); }} className={dark ? "rounded-md p-2 text-white/60 hover:bg-white/10 hover:text-white" : "rounded-md p-2 text-muted-foreground hover:bg-secondary hover:text-ink"}><LogOut className="size-5" /></button>
          </div>
        )}
      </div>
    </header>
  );
}
