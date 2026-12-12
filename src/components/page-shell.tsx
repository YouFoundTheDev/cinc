"use client";
import { AppHeader } from "./app-header";

/** Cadrul comun al ecranelor secundare: masthead întunecat cu navigare, titlu, acțiuni. */
export function PageShell({ title, subtitle, actions, children, connected = true, clockOffsetDays = 0, now }: {
  title: string; subtitle?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode;
  connected?: boolean; clockOffsetDays?: number; now: string;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <div className="masthead shrink-0">
        <AppHeader tone="dark" connected={connected} clockOffsetDays={clockOffsetDays} now={now} />
        <div className="flex items-end justify-between gap-8 px-10 pb-7 pt-3">
          <div>
            <h1 className="font-heading text-[2.4rem] font-extrabold leading-none text-white" data-testid="page-title">{title}</h1>
            {subtitle && <p className="mt-2 max-w-3xl text-white/65">{subtitle}</p>}
          </div>
          <div className="flex shrink-0 items-center gap-3">{actions}</div>
        </div>
      </div>
      <div className="mx-auto w-full max-w-[1760px] flex-1 px-10 py-6">{children}</div>
    </div>
  );
}
