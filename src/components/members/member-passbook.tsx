"use client";

import { useState } from "react";
import { CheckCircle2, AlertTriangle, Clock, ShieldAlert, Trophy, IndianRupee } from "lucide-react";
import { cn } from "@/lib/utils";
import { deriveInstalmentDisplayState, formatDateIN, formatINR } from "@/lib/domain/chit";
import { InstalmentStatusBadge } from "@/components/ui/status-badge";
import { Button } from "@/components/ui/button";
import type { Instalment } from "@/types/database";

export function MemberPassbook({
  instalments,
  liftMonth,
  canRecordPayment = false,
  canApplyAdjustment = false,
  onPayInstalment,
  onApplyAdjustment,
}: {
  instalments: Instalment[];
  liftMonth?: number | null;
  canRecordPayment?: boolean;
  canApplyAdjustment?: boolean;
  onPayInstalment?: (inst: Instalment) => void;
  onApplyAdjustment?: (inst: Instalment) => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const sorted = [...instalments].sort((a, b) => a.month_number - b.month_number);
  const selected = sorted.find((i) => i.id === selectedId) ?? null;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h3 className="text-base font-bold">20-Month Stamp Passbook</h3>
          <p className="text-xs text-muted-foreground">
            Tap any month stamp to inspect due date, balance, or record payment.
          </p>
        </div>
        <div className="text-xs font-semibold text-emerald-brand dark:text-[#5CD3A4]">
          {sorted.filter((i) => i.status === "paid").length} / {sorted.length} Paid
        </div>
      </div>

      {/* Responsive 20-stamp grid: 2 cols at 320px, 4 on sm, 5 on md+ */}
      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2.5 sm:gap-3">
        {sorted.map((inst) => {
          const state = deriveInstalmentDisplayState(inst);
          const isPaid = state === "paid";
          const isLiftMonth = liftMonth === inst.month_number;
          const isSelected = selectedId === inst.id;

          return (
            <button
              key={inst.id}
              type="button"
              onClick={() => setSelectedId(isSelected ? null : inst.id)}
              className={cn(
                "stamp-perspective group h-[112px] text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-2xl",
                isSelected && "ring-2 ring-gold ring-offset-2 ring-offset-background"
              )}
              aria-label={`Month ${inst.month_number}, ${state}, due ${formatINR(inst.due_amount)}, paid ${formatINR(inst.paid_amount)}`}
            >
              <div className={cn("stamp-inner relative h-full w-full", isPaid && "stamp-flipped")}>
                {/* Front Face (Unpaid / Partial / Overdue / Review) */}
                <div
                  className={cn(
                    "stamp-face absolute inset-0 rounded-2xl border p-2.5 flex flex-col justify-between transition-colors",
                    state === "overdue"
                      ? "bg-[#FDECE9] dark:bg-[#3B1712] border-coral/50"
                      : state === "review"
                        ? "bg-[#FDECE9] dark:bg-[#3B1712] border-coral"
                        : state === "due_today"
                          ? "bg-[#FDEAB8]/70 dark:bg-[#3A2B05] border-gold"
                          : state === "partial"
                            ? "bg-[#EFEAFA] dark:bg-[#241A47] border-violet-brand/40"
                            : "bg-card border-border hover:border-gold/60"
                  )}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-extrabold text-foreground">
                      M{String(inst.month_number).padStart(2, "0")}
                    </span>
                    {isLiftMonth && (
                      <span title="Lift month" className="text-gold">
                        <Trophy className="h-3.5 w-3.5" />
                      </span>
                    )}
                    {state === "overdue" && <AlertTriangle className="h-3.5 w-3.5 text-coral" />}
                    {state === "review" && <ShieldAlert className="h-3.5 w-3.5 text-coral" />}
                    {state === "upcoming" && <Clock className="h-3.5 w-3.5 text-muted-foreground" />}
                  </div>

                  <div>
                    <div className="text-sm font-bold tabular-money text-foreground">
                      {formatINR(inst.due_amount)}
                    </div>
                    {Number(inst.paid_amount) > 0 && !isPaid && (
                      <div className="text-[10px] font-semibold text-violet-brand dark:text-[#BBA7F5] tabular-money">
                        Paid {formatINR(inst.paid_amount)}
                      </div>
                    )}
                    <div className="text-[10px] text-muted-foreground mt-0.5 truncate">
                      {formatDateIN(inst.due_date)}
                    </div>
                  </div>
                </div>

                {/* Back Face (Flipped PAID Royal Stamp!) */}
                <div className="stamp-face stamp-back absolute inset-0 rounded-2xl border-2 border-emerald-brand/60 bg-gradient-to-br from-[#E6F6EF] to-[#CCF0E0] dark:from-[#0D3124] dark:to-[#0A251B] p-2.5 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-extrabold text-[#0B6642] dark:text-[#5CD3A4]">
                      M{String(inst.month_number).padStart(2, "0")}
                    </span>
                    {isLiftMonth && <Trophy className="h-3.5 w-3.5 text-gold" />}
                  </div>

                  <div className="flex flex-col items-center justify-center my-auto">
                    <div className="inline-flex items-center gap-1 rounded-full border-2 border-emerald-brand/70 px-2 py-0.5 -rotate-6 text-[10px] font-black tracking-wider uppercase text-[#0B6642] dark:text-[#5CD3A4]">
                      <CheckCircle2 className="h-3 w-3" />
                      PAID
                    </div>
                  </div>

                  <div className="text-[10px] font-bold text-[#0B6642] dark:text-[#5CD3A4] text-center tabular-money">
                    {formatINR(inst.paid_amount)}
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Stamp Detail Drawer Card */}
      {selected && (
        <div className="rounded-2xl border border-gold/50 bg-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-sm">Month {selected.month_number} Instalment</span>
              <InstalmentStatusBadge state={deriveInstalmentDisplayState(selected)} />
              {selected.is_post_lift && (
                <span className="text-[10px] font-bold uppercase tracking-wide text-gold">
                  Post-Lift Rate
                </span>
              )}
            </div>
            <div className="text-xs text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 tabular-money">
              <span>Due Date: <strong className="text-foreground">{formatDateIN(selected.due_date)}</strong></span>
              <span>Due: <strong className="text-foreground">{formatINR(selected.due_amount)}</strong></span>
              <span>Paid: <strong className="text-emerald-brand dark:text-[#5CD3A4]">{formatINR(selected.paid_amount)}</strong></span>
              <span>
                Balance:{" "}
                <strong className="text-foreground">
                  {formatINR(Math.max(0, Number(selected.due_amount) - Number(selected.paid_amount)))}
                </strong>
              </span>
            </div>
            {selected.post_lift_review_needed && (
              <p className="text-xs font-medium text-coral mt-1">
                This instalment was already paid before the lift. We did not alter it automatically.
                Pending difference: {formatINR(selected.post_lift_difference)}.
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {selected.post_lift_review_needed && canApplyAdjustment && onApplyAdjustment && (
              <Button variant="outline" size="sm" onClick={() => onApplyAdjustment(selected)}>
                Apply +{formatINR(selected.post_lift_difference)} Due
              </Button>
            )}
            {canRecordPayment &&
              onPayInstalment &&
              Number(selected.paid_amount) < Number(selected.due_amount) && (
                <Button variant="gold" size="sm" onClick={() => onPayInstalment(selected)}>
                  <IndianRupee className="h-3.5 w-3.5" />
                  Collect {formatINR(Number(selected.due_amount) - Number(selected.paid_amount))}
                </Button>
              )}
          </div>
        </div>
      )}
    </div>
  );
}
