"use client";
import Link from "next/link";
import { motion } from "motion/react";
import { FileCode2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { fmtDayMonth, fmtDateTime } from "@/lib/format";
import type { BoardItem } from "@/lib/referrals/queries";
import { AlertBadge, PriorityChip } from "./alert-badge";
import { CallButton } from "./call-button";
import { StageRing } from "./stage-ring";

function dateLine(i: BoardItem): string {
  switch (i.status) {
    case "emisa": return `Emisă ${fmtDayMonth(i.issuedAt)} · expiră ${fmtDayMonth(i.expiresAt)}`;
    case "programata": return `${fmtDateTime(i.scheduledAt!)} · ${i.scheduledPlace}`;
    case "efectuata": return `Efectuată ${fmtDayMonth(i.performedAt!)}`;
    case "scrisoare_primita": return `Scrisoare primită ${fmtDayMonth(i.letterReceivedAt!)}`;
    case "expirata": return `A expirat ${fmtDayMonth(i.expiresAt)}`;
    case "blocata": return i.blockedReason ?? "Blocată";
  }
}

export function ReferralCard({ item, flash, compact, index = 0, intro = false }: { item: BoardItem; flash?: boolean; compact?: boolean; index?: number; intro?: boolean }) {
  const level = item.alert.level;
  return (
    <motion.div
      layout="position"
      layoutId={`ref-${item.id}`}
      initial={intro ? { opacity: 0, y: 10 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 380, damping: 34, mass: 0.9, opacity: { delay: Math.min(index, 8) * 0.04, duration: 0.35 } }}
      className={cn("relative", flash && "animate-flash rounded-2xl")}
    >
      <div
        data-testid={`card-${item.id}`}
        data-level={level}
        data-status={item.status}
        className={cn(
          "group relative overflow-hidden rounded-2xl border bg-hartie shadow-[0_1px_0_rgba(20,48,58,0.04),0_8px_20px_-14px_rgba(20,48,58,0.35)] transition-all hover:-translate-y-px hover:shadow-[0_10px_26px_-12px_rgba(20,48,58,0.45)] focus-within:shadow-md",
          compact ? "px-3.5 py-3" : "px-3.5 py-2.5 min-[1600px]:px-4 min-[1600px]:py-3.5",
          level === "rosu" && "animate-pulso-rosu border-rosu/70 bg-[#FFF7F5]",
          level === "galben" && "border-galben/30",
          level === "verde" && "border-verde/25",
          level === "none" && "border-border",
        )}
      >
        <div className="flex items-start gap-3.5">
          <StageRing name={item.patientName} status={item.status} level={level} size={compact ? 42 : 50} />
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <Link href={`/pacient/${item.patientId}`} className="block truncate font-heading text-[1.18rem] font-semibold leading-tight text-ink after:absolute after:inset-0 after:content-['']">
                  {item.patientName}
                </Link>
                <div className="mt-0.5 text-[0.9rem] text-muted-foreground">{item.age} ani · <span className="font-semibold text-ink/85">{item.specialty}</span></div>
              </div>
              <PriorityChip priority={item.priority} className="shrink-0" />
            </div>
            {!compact && <p className="mt-1 line-clamp-1 text-[0.875rem] leading-snug min-[1600px]:mt-1.5 min-[1600px]:line-clamp-2 min-[1600px]:text-[0.9rem] text-ink/75">{item.reason}</p>}
            <div className="mt-1.5 flex flex-col gap-1 min-[1600px]:mt-2 min-[1600px]:gap-1.5">
              <AlertBadge item={item} className="w-fit max-w-full" />
              {item.pendingLetterId && <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-ink px-2.5 py-1 text-[0.8125rem] font-medium text-white" data-testid="pending-chip"><FileCode2 className="size-4 text-[#5FD0C4]" aria-hidden />Scrisoare de validat</span>}
              <div className="truncate text-[0.8125rem] text-muted-foreground" data-secondary>{dateLine(item)}</div>
              {!compact && (item.status === "emisa" || item.status === "programata") && (
                <CallButton
                  referralId={item.id}
                  urgent={level === "rosu"}
                  className={cn(level === "rosu" ? "mt-1 w-full justify-center py-2.5" : "absolute bottom-3 right-3 opacity-0 shadow-md transition-opacity focus-visible:opacity-100 group-hover:opacity-100")}
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
