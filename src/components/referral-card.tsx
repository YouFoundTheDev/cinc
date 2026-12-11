"use client";
import Link from "next/link";
import { motion } from "motion/react";
import { FileCode2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { fmtDayMonth, fmtDateTime } from "@/lib/format";
import type { BoardItem } from "@/lib/referrals/queries";
import { AlertBadge, PriorityChip } from "./alert-badge";
import { CallButton } from "./call-button";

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

export function ReferralCard({ item, flash, compact }: { item: BoardItem; flash?: boolean; compact?: boolean }) {
  const level = item.alert.level;
  return (
    <motion.div
      layout="position"
      layoutId={`ref-${item.id}`}
      transition={{ type: "spring", stiffness: 380, damping: 34, mass: 0.9 }}
      className={cn("relative", flash && "animate-flash rounded-xl")}
    >
      <div
        data-testid={`card-${item.id}`}
        data-level={level}
        data-status={item.status}
        className={cn(
          "group relative overflow-hidden rounded-xl border bg-hartie py-3 pl-5 pr-4 transition-shadow focus-within:shadow-md hover:shadow-md",
          level === "rosu" ? "border-rosu/60 animate-pulso-rosu" : "border-border",
        )}
      >
        <span
          aria-hidden
          className={cn(
            "absolute inset-y-0 left-0 w-1.5",
            level === "rosu" && "bg-rosu", level === "galben" && "bg-galben", level === "verde" && "bg-verde",
            level === "none" && "bg-border",
          )}
        />
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link href={`/pacient/${item.patientId}`} className="block truncate font-heading text-[1.15rem] font-semibold leading-tight text-ink after:absolute after:inset-0 after:content-['']">
              {item.patientName}
            </Link>
            <div className="mt-0.5 text-sm text-muted-foreground">{item.age} ani · <span className="font-medium text-ink/80">{item.specialty}</span></div>
          </div>
          <PriorityChip priority={item.priority} />
        </div>
        {!compact && <p className="mt-2 line-clamp-2 text-[0.9rem] leading-snug text-ink/80">{item.reason}</p>}
        <div className="mt-2.5 flex items-end justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1.5">
            <AlertBadge item={item} className="w-fit" />
            {item.pendingLetterId && <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-ink px-2.5 py-1 text-[0.8125rem] font-medium text-white" data-testid="pending-chip"><FileCode2 className="size-4 text-[#5FD0C4]" aria-hidden />Scrisoare de validat</span>}
            <div className="truncate text-[0.8125rem] text-muted-foreground" data-secondary>{dateLine(item)}</div>
          </div>
          {!compact && (item.status === "emisa" || item.status === "programata") && (
            <CallButton
              referralId={item.id}
              urgent={level === "rosu"}
              className={cn("shrink-0", level !== "rosu" && "absolute bottom-3 right-3 opacity-0 shadow-md transition-opacity focus-visible:opacity-100 group-hover:opacity-100")}
            />
          )}
        </div>
      </div>
    </motion.div>
  );
}
