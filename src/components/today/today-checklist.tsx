"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  MessageCircle,
  Undo2,
  AlertTriangle,
  CalendarClock,
  Clock,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useCoinCelebration } from "@/components/coin-celebration";
import { recordPaymentAction, voidPaymentAction } from "@/lib/actions/payments";
import { logReminderAction } from "@/lib/actions/reminders";
import {
  buildWhatsAppReminderMessage,
  buildWhatsAppUrl,
  formatDateIN,
  formatINR,
  getTodayIso,
} from "@/lib/domain/chit";
import type { ReminderCategory, ReminderLanguage } from "@/types/database";

export interface TodayItem {
  instalment_id: string;
  member_id: string;
  member_name: string;
  phone: string;
  whatsapp: string;
  preferred_language: ReminderLanguage;
  slot_number: number;
  group_id: string;
  group_name: string;
  group_code: string;
  month_number: number;
  due_date: string;
  due_amount: number;
  paid_amount: number;
  balance: number;
  category: ReminderCategory;
}

const CATEGORIES: { key: "all" | ReminderCategory; label: string }[] = [
  { key: "all", label: "All Actionable" },
  { key: "overdue", label: "Overdue" },
  { key: "due_today", label: "Due Today" },
  { key: "upcoming_3", label: "Next 3 Days" },
  { key: "upcoming_7", label: "Next 7 Days" },
];

export function TodayChecklist({ items }: { items: TodayItem[] }) {
  const router = useRouter();
  const { celebrate } = useCoinCelebration();
  const [tab, setTab] = useState<"all" | ReminderCategory>("all");
  const [lang, setLang] = useState<ReminderLanguage>("en");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [paidToday, setPaidToday] = useState<Record<string, string>>({}); // instalment_id -> payment_id

  const counts = {
    all: items.length,
    overdue: items.filter((i) => i.category === "overdue").length,
    due_today: items.filter((i) => i.category === "due_today").length,
    upcoming_3: items.filter((i) => i.category === "upcoming_3").length,
    upcoming_7: items.filter((i) => i.category === "upcoming_7").length,
  };

  const visible = tab === "all" ? items : items.filter((i) => i.category === tab);

  async function handleOneTapPaid(item: TodayItem) {
    setBusyId(item.instalment_id);
    try {
      const res = await recordPaymentAction({
        member_id: item.member_id,
        amount: item.balance,
        method: "cash",
        payment_date: getTodayIso(),
        reference_number: null,
        notes: `Collected via Today screen (Month ${item.month_number})`,
        target_instalment_id: item.instalment_id,
      });
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Failed to mark paid.");
        return;
      }
      setPaidToday((prev) => ({ ...prev, [item.instalment_id]: res.data!.id }));
      celebrate(item.balance);
      toast.success(`${item.member_name} marked Paid!`, {
        action: {
          label: "Undo",
          onClick: () => handleUndo(item.instalment_id, res.data!.id, item.member_name),
        },
      });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleUndo(instalmentId: string, paymentId: string, name: string) {
    setBusyId(instalmentId);
    try {
      const res = await voidPaymentAction(paymentId, "Undone from Today screen");
      if (!res.ok) {
        toast.error(res.error ?? "Could not undo.");
        return;
      }
      setPaidToday((prev) => {
        const next = { ...prev };
        delete next[instalmentId];
        return next;
      });
      toast.success(`Undone payment for ${name}.`);
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleWhatsApp(item: TodayItem) {
    const chosenLang = lang;
    const msg = buildWhatsAppReminderMessage({
      memberName: item.member_name,
      groupName: item.group_name,
      monthNumber: item.month_number,
      amountDue: item.balance,
      dueDate: item.due_date,
      category: item.category,
      language: chosenLang,
    });
    const number = item.whatsapp || item.phone;
    await logReminderAction({
      groupId: item.group_id,
      memberId: item.member_id,
      instalmentId: item.instalment_id,
      category: item.category,
      language: chosenLang,
      message: msg,
      whatsappNumber: number,
    });
    toast.success(`Reminder logged (${chosenLang === "ta" ? "Tamil" : "English"}).`);
    window.open(buildWhatsAppUrl(number, msg), "_blank", "noopener,noreferrer");
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold">Today&apos;s Collections</h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            One-tap Paid (with Undo) and pre-filled WhatsApp reminders in English or Tamil.
          </p>
        </div>
        <div className="inline-flex rounded-xl border border-border bg-card p-1 self-start">
          <button
            type="button"
            onClick={() => setLang("en")}
            className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
              lang === "en" ? "bg-navy text-gold dark:bg-gold dark:text-navy-deep" : "text-muted-foreground"
            }`}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => setLang("ta")}
            className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
              lang === "ta" ? "bg-navy text-gold dark:bg-gold dark:text-navy-deep" : "text-muted-foreground"
            }`}
          >
            தமிழ்
          </button>
        </div>
      </div>

      {/* Category tabs */}
      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((c) => (
          <button
            key={c.key}
            type="button"
            onClick={() => setTab(c.key)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
              tab === c.key
                ? "bg-navy text-gold border-navy dark:bg-gold dark:text-navy-deep"
                : "bg-card border-border text-foreground hover:bg-secondary"
            }`}
          >
            {c.label} ({counts[c.key as keyof typeof counts] ?? 0})
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <Card className="p-10 text-center space-y-2">
          <CheckCircle2 className="h-9 w-9 text-emerald-brand mx-auto" />
          <h2 className="font-bold text-base">All caught up!</h2>
          <p className="text-xs text-muted-foreground">No pending instalments in this category.</p>
        </Card>
      ) : (
        <div className="space-y-2.5">
          {visible.map((item) => {
            const donePaymentId = paidToday[item.instalment_id];
            const isBusy = busyId === item.instalment_id;

            return (
              <Card
                key={item.instalment_id}
                className={`p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all ${
                  donePaymentId ? "opacity-70 bg-secondary/50" : ""
                }`}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm">{item.member_name}</span>
                    <Badge variant="outline">
                      {item.group_code} #{item.slot_number}
                    </Badge>
                    {item.category === "overdue" && (
                      <Badge variant="coral">
                        <AlertTriangle className="h-3 w-3" />
                        Overdue
                      </Badge>
                    )}
                    {item.category === "due_today" && (
                      <Badge variant="gold">
                        <CalendarClock className="h-3 w-3" />
                        Due Today
                      </Badge>
                    )}
                    {(item.category === "upcoming_3" || item.category === "upcoming_7") && (
                      <Badge variant="violet">
                        <Clock className="h-3 w-3" />
                        {item.category === "upcoming_3" ? "Within 3d" : "Within 7d"}
                      </Badge>
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground tabular-money">
                    Month {item.month_number} • Due {formatDateIN(item.due_date)} •{" "}
                    <strong className="text-foreground text-sm">{formatINR(item.balance)}</strong>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  {donePaymentId ? (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => handleUndo(item.instalment_id, donePaymentId, item.member_name)}
                    >
                      <Undo2 className="h-3.5 w-3.5" />
                      Undo
                    </Button>
                  ) : (
                    <>
                      <Button
                        variant="emerald"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => handleOneTapPaid(item)}
                      >
                        {isBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
                        Paid
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleWhatsApp(item)}
                      >
                        <MessageCircle className="h-3.5 w-3.5 text-emerald-brand" />
                        WhatsApp ({lang === "ta" ? "தமிழ்" : "EN"})
                      </Button>
                    </>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
