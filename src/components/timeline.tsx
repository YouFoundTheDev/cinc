import {
  BadgeCheck, CalendarCheck, CheckCheck, HelpCircle, PhoneIncoming, CalendarX2, FileCode2, FileOutput, MailCheck, MessageSquare, Phone, PhoneOff,
  Search, ShieldAlert, Siren, StickyNote, Stethoscope, TriangleAlert, type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { fmtDateTime } from "@/lib/format";
import type { schema } from "@/lib/db";

type Ev = typeof schema.events.$inferSelect;

export const ICONS: Record<string, { icon: LucideIcon; tone: string; label: string }> = {
  emisa: { icon: FileOutput, tone: "bg-albastru-soft text-albastru", label: "Emitere" },
  alerta: { icon: Siren, tone: "bg-rosu-soft text-rosu", label: "Alertă" },
  apel_initiat: { icon: Phone, tone: "bg-accent text-bucla", label: "Apel" },
  apel_incheiat: { icon: PhoneOff, tone: "bg-accent text-bucla", label: "Apel" },
  bariera: { icon: TriangleAlert, tone: "bg-galben-soft text-galben", label: "Barieră" },
  locuri_cautate: { icon: Search, tone: "bg-accent text-bucla", label: "Căutare locuri" },
  programata: { icon: CalendarCheck, tone: "bg-albastru-soft text-albastru", label: "Programare" },
  escaladata: { icon: ShieldAlert, tone: "bg-rosu-soft text-rosu", label: "Predat medicului" },
  mesaj_hl7: { icon: FileCode2, tone: "bg-grafit-soft text-grafit", label: "Mesaj HL7" },
  efectuata: { icon: Stethoscope, tone: "bg-albastru-soft text-albastru", label: "Efectuat" },
  scrisoare_primita: { icon: MailCheck, tone: "bg-verde-soft text-verde", label: "Scrisoare" },
  validata: { icon: BadgeCheck, tone: "bg-verde-soft text-verde", label: "Validare" },
  expirata: { icon: CalendarX2, tone: "bg-grafit-soft text-grafit", label: "Expirare" },
  sms: { icon: MessageSquare, tone: "bg-accent text-bucla", label: "SMS" },
  rezolvat: { icon: CheckCheck, tone: "bg-verde-soft text-verde", label: "Rezolvat" },
  intrebare: { icon: HelpCircle, tone: "bg-galben-soft text-galben", label: "Întrebare" },
  reapelare: { icon: PhoneIncoming, tone: "bg-accent text-bucla", label: "Reapelare" },
  nota: { icon: StickyNote, tone: "bg-grafit-soft text-grafit", label: "Notă" },
};

/** Cele mai noi evenimente sus. */
export function Timeline({ events }: { events: Ev[] }) {
  const sorted = [...events].sort((a, b) => +new Date(b.at) - +new Date(a.at) || b.id - a.id);
  return (
    <ol className="relative space-y-4 before:absolute before:bottom-2 before:left-[1.05rem] before:top-2 before:w-px before:bg-border" data-testid="timeline">
      {sorted.map((e) => {
        const meta = ICONS[e.type] ?? ICONS.nota;
        const Icon = meta.icon;
        return (
          <li key={e.id} className="relative flex gap-4" data-testid="timeline-event" data-type={e.type}>
            <span className={cn("relative z-10 grid size-9 shrink-0 place-items-center rounded-full ring-4 ring-hartie", meta.tone)}>
              <Icon className="size-4.5" aria-hidden />
            </span>
            <div className="min-w-0 pt-0.5">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-medium text-ink">{e.title}</span>
                <span className="text-sm text-muted-foreground">{fmtDateTime(e.at)} · {e.actor}</span>
              </div>
              {e.detail && <p className="mt-0.5 text-[0.9rem] leading-snug text-ink/75">{e.detail}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
