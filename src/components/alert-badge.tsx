import { CalendarX2, CircleCheck, Clock3, Hourglass, Lock, Siren, Zap, Ribbon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { BoardItem } from "@/lib/referrals/queries";

/** Starea se citește din culoare + iconiță + etichetă (nu doar culoare). */
export function AlertBadge({ item, className }: { item: Pick<BoardItem, "alert" | "status">; className?: string }) {
  const { level, reason } = item.alert;
  const base = "inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.8125rem] font-medium leading-tight";
  if (level === "rosu")
    return <span className={cn(base, "bg-rosu text-white", className)}><Siren className="size-4 shrink-0" aria-hidden /><span className="truncate"><b className="font-semibold">Roșu</b> · {reason}</span></span>;
  if (level === "galben")
    return <span className={cn(base, "bg-galben-soft text-galben ring-1 ring-inset ring-galben/25", className)}><Hourglass className="size-4 shrink-0" aria-hidden /><span className="truncate"><b className="font-semibold">Galben</b> · {reason}</span></span>;
  if (level === "verde")
    return <span className={cn(base, "bg-verde-soft text-verde", className)}><CircleCheck className="size-4 shrink-0" aria-hidden /><span className="truncate"><b className="font-semibold">Verde</b> · {reason}</span></span>;
  if (item.status === "expirata")
    return <span className={cn(base, "bg-grafit-soft text-grafit", className)}><CalendarX2 className="size-4 shrink-0" aria-hidden />{reason}</span>;
  if (item.status === "blocata")
    return <span className={cn(base, "bg-grafit-soft text-grafit", className)}><Lock className="size-4 shrink-0" aria-hidden />{reason}</span>;
  return <span className={cn(base, "px-0 font-normal text-muted-foreground", className)}><Clock3 className="size-4 shrink-0" aria-hidden /><span className="truncate">{reason}</span></span>;
}

export function PriorityChip({ priority, className }: { priority: BoardItem["priority"]; className?: string }) {
  if (priority === "normala") return null;
  const Icon = priority === "urgenta" ? Zap : Ribbon;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-md border border-ink/20 bg-hartie px-1.5 py-0.5 text-xs font-semibold text-ink", className)}>
      <Icon className="size-3.5" aria-hidden />
      {priority === "urgenta" ? "Urgentă" : "Oncologică"}
    </span>
  );
}
