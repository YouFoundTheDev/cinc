"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BarChart3, ChevronDown, FileCode2, LayoutDashboard, LogOut, Phone, ScrollText, ShieldCheck, Stethoscope, Users, FileText } from "lucide-react";
import { Wordmark } from "./loop-mark";
import { LiveDot } from "./live-dot";
import { ClockChip } from "./clock-chip";
import { useSessionUser } from "./session-context";
import { InboxBell } from "./inbox-bell";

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
    { href: "/raport", label: "Raport", icon: BarChart3, match: (p: string) => p.startsWith("/raport") },
    ...(user?.role === "medic" ? [{ href: "/audit", label: "Audit", icon: ScrollText, match: (p: string) => p.startsWith("/audit") }] : []),
  ];
  const MORE = [
    { href: "/conformitate", label: "Securitate și conformitate", icon: ShieldCheck },
    { href: "/sistem", label: "Sistem (verificare)", icon: Stethoscope },
  ];
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (!moreRef.current?.contains(e.target as Node)) setMoreOpen(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);
  const moreOn = MORE.some((m) => path.startsWith(m.href));
  return (
    <header className={dark ? "flex h-[72px] shrink-0 items-center justify-between gap-3 px-5 text-white min-[1600px]:px-10" : "flex h-[76px] shrink-0 items-center justify-between gap-3 border-b border-border bg-hartie px-5 min-[1600px]:px-10"} data-secondary-keep>
      <Link href="/" aria-label="CINC — pagina principală" className="shrink-0"><Wordmark tagline dark={dark} /></Link>
      <nav aria-label="Navigare principală" className="flex items-center gap-0.5 min-[1600px]:gap-1" data-secondary data-testid="main-nav">
        {NAV.map((n) => {
          const Icon = n.icon; const on = n.match(path);
          return (
            <Link key={n.href} href={n.href} aria-current={on ? "page" : undefined}
              className={dark
                ? `inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-[0.9rem] whitespace-nowrap min-[1600px]:px-3 min-[1600px]:text-[0.95rem] font-medium transition-colors ${on ? "bg-white/14 text-white" : "text-white/65 hover:bg-white/8 hover:text-white"}`
                : `inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-[0.9rem] whitespace-nowrap min-[1600px]:px-3 min-[1600px]:text-[0.95rem] font-medium transition-colors ${on ? "bg-secondary text-ink" : "text-ink/65 hover:bg-secondary hover:text-ink"}`}>
              <Icon className="size-4 max-[1535px]:hidden" aria-hidden />{n.label}
            </Link>
          );
        })}
        <div className="relative" ref={moreRef}>
          <button type="button" onClick={() => setMoreOpen((o) => !o)} aria-expanded={moreOpen} data-testid="nav-more"
            className={dark
              ? `inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-[0.9rem] whitespace-nowrap min-[1600px]:px-3 min-[1600px]:text-[0.95rem] font-medium transition-colors ${moreOn ? "bg-white/14 text-white" : "text-white/65 hover:bg-white/8 hover:text-white"}`
              : `inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-[0.9rem] whitespace-nowrap min-[1600px]:px-3 min-[1600px]:text-[0.95rem] font-medium transition-colors ${moreOn ? "bg-secondary text-ink" : "text-ink/65 hover:bg-secondary hover:text-ink"}`}>
            Mai mult<ChevronDown className="size-4" aria-hidden />
          </button>
          {moreOpen && (
            <div className="absolute right-0 top-full z-50 mt-1.5 w-[300px] rounded-xl border border-border bg-hartie p-1.5 shadow-xl" role="menu">
              {MORE.map((m) => { const Icon = m.icon; return (
                <Link key={m.href} href={m.href} role="menuitem" onClick={() => setMoreOpen(false)} className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[0.95rem] font-medium text-ink hover:bg-secondary"><Icon className="size-4 text-bucla" aria-hidden />{m.label}</Link>
              ); })}
            </div>
          )}
        </div>
      </nav>
      <div className="flex shrink-0 items-center gap-3 min-[1600px]:gap-5">
        <ClockChip offsetDays={clockOffsetDays} now={now} dark={dark} />
        <LiveDot connected={connected} dark={dark} />
        <InboxBell dark={dark} />
        {user && (
          <div className={dark ? "flex items-center gap-3 border-l border-white/15 pl-3 min-[1600px]:pl-5" : "flex items-center gap-3 border-l border-border pl-3 min-[1600px]:pl-5"} data-testid="user-chip">
            <div className="text-right leading-tight max-[1499px]:hidden">
              <div className={dark ? "text-sm font-medium text-white" : "text-sm font-medium text-ink"}>{user.name}</div>
              <div className={dark ? "text-xs text-white/60" : "text-xs text-muted-foreground"} data-testid="user-role">{user.role === "medic" ? "medic de familie" : "asistent(ă) medical(ă)"}</div>
            </div>
            <div aria-hidden className={dark ? "grid size-10 place-items-center rounded-full bg-[#5FD0C4] font-heading text-sm font-bold text-ink" : "grid size-10 place-items-center rounded-full bg-ink font-heading text-sm font-bold text-white"}>{initials(user.name)}</div>
            <button type="button" aria-label="Deconectare" title="Deconectare" data-testid="logout" data-secondary onClick={async () => { await fetch("/api/auth/logout", { method: "POST" }); router.replace("/login"); router.refresh(); }} className={dark ? "rounded-md p-2 text-white/60 hover:bg-white/10 hover:text-white" : "rounded-md p-2 text-muted-foreground hover:bg-secondary hover:text-ink"}><LogOut className="size-5" /></button>
          </div>
        )}
      </div>
    </header>
  );
}
