"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { QrCode, Loader2, CheckCircle2, Clock } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { submitMemberUpiPaymentAction } from "@/lib/actions/payments";
import { getTodayIso } from "@/lib/domain/chit";
import type { UpiSettings } from "@/types/database";

export function MemberUpiPayForm({
  members,
  upi,
}: {
  members: Array<{ id: string; label: string; suggestedAmount: number }>;
  upi: UpiSettings | null;
}) {
  const router = useRouter();
  const [memberId, setMemberId] = useState(members[0]?.id ?? "");
  const [amount, setAmount] = useState(String(members[0]?.suggestedAmount ?? 5000));
  const [ref, setRef] = useState("");
  const [date, setDate] = useState(getTodayIso());
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await submitMemberUpiPaymentAction({
        member_id: memberId,
        amount: Number(amount),
        reference_number: ref,
        payment_date: date,
        notes: notes || null,
      });
      if (!res.ok) {
        toast.error(res.error ?? "Failed to submit UPI payment.");
        return;
      }
      toast.success("UPI payment submitted! It will count once confirmed by the owner.");
      setRef("");
      setNotes("");
      router.push("/portal");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      {/* QR Display Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <QrCode className="h-5 w-5 text-gold" />
            Scan &amp; Pay via UPI
          </CardTitle>
          <CardDescription>{upi?.payee_name || "Kubera Chit Funds"}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {upi?.qr_public_url ? (
            <div className="rounded-2xl border-2 border-gold/40 bg-white p-4 flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={upi.qr_public_url}
                alt="Kubera Chit Funds UPI QR Code"
                className="max-h-64 w-auto object-contain rounded-lg"
              />
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
              The owner has not uploaded a UPI QR code yet. Please pay via UPI ID below or contact the office.
            </div>
          )}

          {upi?.upi_id && (
            <div className="rounded-xl bg-secondary p-3 text-center">
              <div className="text-[11px] uppercase font-semibold text-muted-foreground">UPI ID</div>
              <div className="font-mono font-bold text-sm select-all">{upi.upi_id}</div>
            </div>
          )}

          <div className="space-y-2 text-xs text-muted-foreground leading-relaxed">
            <p>{upi?.instructions_en}</p>
            <p className="font-medium text-foreground/80">{upi?.instructions_ta}</p>
          </div>
        </CardContent>
      </Card>

      {/* Submission Form */}
      <Card>
        <CardHeader>
          <CardTitle>Submit Payment Reference</CardTitle>
          <CardDescription className="flex items-center gap-1.5 text-gold font-semibold">
            <Clock className="h-3.5 w-3.5" />
            Counts only after the owner confirms it
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {members.length > 1 && (
              <div className="space-y-1.5">
                <Label htmlFor="up-mem">Chit Slot</Label>
                <Select id="up-mem" value={memberId} onChange={(e) => setMemberId(e.target.value)}>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>{m.label}</option>
                  ))}
                </Select>
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="up-amt">Amount Paid (₹)</Label>
              <Input
                id="up-amt"
                type="number"
                min={1}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="text-lg font-bold tabular-money"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="up-ref">12-Digit UTR / UPI Reference Number</Label>
              <Input
                id="up-ref"
                placeholder="e.g. 432198765432"
                value={ref}
                onChange={(e) => setRef(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="up-date">Payment Date</Label>
              <Input id="up-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="up-notes">Notes (optional)</Label>
              <Textarea id="up-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            <Button type="submit" variant="gold" size="lg" className="w-full" disabled={submitting || !memberId}>
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Submitting...
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  Submit for Owner Confirmation
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
