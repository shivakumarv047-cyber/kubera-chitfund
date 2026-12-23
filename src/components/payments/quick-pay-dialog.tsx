"use client";

import { useState } from "react";
import { Loader2, IndianRupee, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { recordPaymentAction } from "@/lib/actions/payments";
import { getTodayIso } from "@/lib/domain/chit";
import { useCoinCelebration } from "@/components/coin-celebration";
import type { PaymentMethod } from "@/types/database";

export interface QuickMemberOption {
  id: string;
  name: string;
  slot_number: number;
  group_code: string;
  group_name: string;
  suggested_amount?: number;
}

const METHODS: { value: PaymentMethod; label: string }[] = [
  { value: "cash", label: "Cash" },
  { value: "upi", label: "UPI" },
  { value: "bank", label: "Bank" },
  { value: "cheque", label: "Cheque" },
  { value: "other", label: "Other" },
];

/**
 * 3-Tap Quick Payment Dialog:
 * Tap 1: Choose member (pre-filled when opened from member/Today row)
 * Tap 2: Tap ₹5,000 / ₹6,000 / ₹10,000 chip & method
 * Tap 3: Tap "Save Payment"
 */
export function QuickPayDialog({
  open,
  onOpenChange,
  members,
  defaultMemberId,
  defaultAmount,
  defaultInstalmentId,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  members: QuickMemberOption[];
  defaultMemberId?: string;
  defaultAmount?: number;
  defaultInstalmentId?: string;
  onSuccess?: (receiptId: string) => void;
}) {
  const { celebrate } = useCoinCelebration();
  const [memberId, setMemberId] = useState(defaultMemberId ?? members[0]?.id ?? "");
  const [amount, setAmount] = useState(String(defaultAmount ?? 5000));
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [paymentDate, setPaymentDate] = useState(getTodayIso());
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const activeMemberId = defaultMemberId ?? memberId;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!activeMemberId) {
      toast.error("Please select a member.");
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      toast.error("Enter a valid amount greater than ₹0.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await recordPaymentAction({
        member_id: activeMemberId,
        amount: numericAmount,
        method,
        payment_date: paymentDate,
        reference_number: reference || null,
        notes: notes || null,
        target_instalment_id: defaultInstalmentId || null,
      });

      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Failed to save payment.");
        return;
      }

      celebrate(numericAmount);
      toast.success(`Saved! Receipt ${res.data.receipt_number}`);
      setReference("");
      setNotes("");
      onOpenChange(false);
      onSuccess?.(res.data.id);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <IndianRupee className="h-5 w-5 text-gold" />
            Record Payment
          </DialogTitle>
          <DialogDescription>
            Partial &amp; advance amounts auto-allocate across instalments.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {!defaultMemberId && (
            <div className="space-y-1.5">
              <Label htmlFor="qp-member">1. Member</Label>
              <Select
                id="qp-member"
                value={memberId}
                onChange={(e) => setMemberId(e.target.value)}
                required
              >
                <option value="">Select member...</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} — {m.group_code} (Slot #{m.slot_number})
                  </option>
                ))}
              </Select>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="qp-amount">2. Amount (₹)</Label>
            <div className="grid grid-cols-3 gap-2">
              {[5000, 6000, 10000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAmount(String(preset))}
                  className={`rounded-xl border py-2 text-xs font-bold tabular-money transition-all cursor-pointer ${
                    Number(amount) === preset
                      ? "bg-navy text-gold border-navy dark:bg-gold dark:text-navy-deep"
                      : "bg-card hover:bg-secondary border-border text-foreground"
                  }`}
                >
                  ₹{preset.toLocaleString("en-IN")}
                </button>
              ))}
            </div>
            <Input
              id="qp-amount"
              type="number"
              min="1"
              step="1"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="text-lg font-bold tabular-money h-11"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label>Payment Method</Label>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
              {METHODS.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => setMethod(m.value)}
                  className={`rounded-xl border py-2 px-1 text-xs font-semibold transition-all cursor-pointer ${
                    method === m.value
                      ? "bg-emerald-brand text-white border-emerald-brand"
                      : "bg-card hover:bg-secondary border-border text-foreground"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="qp-date">Date</Label>
              <Input
                id="qp-date"
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="qp-ref">Reference / UTR</Label>
              <Input
                id="qp-ref"
                placeholder="Optional"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="qp-notes">Notes</Label>
            <Textarea
              id="qp-notes"
              rows={2}
              placeholder="Optional note..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <Button type="submit" variant="gold" size="lg" className="w-full" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving Payment...
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" />
                3. Save Payment
              </>
            )}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
