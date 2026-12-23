"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  XCircle,
  Pencil,
  Undo2,
  Printer,
  Plus,
  Loader2,
  ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { PaymentStatusBadge } from "@/components/ui/status-badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { QuickPayDialog, type QuickMemberOption } from "./quick-pay-dialog";
import { useCoinCelebration } from "@/components/coin-celebration";
import {
  confirmPaymentAction,
  rejectPaymentAction,
  updatePaymentAction,
  voidPaymentAction,
} from "@/lib/actions/payments";
import { formatDateIN, formatINR, PAYMENT_METHOD_LABELS } from "@/lib/domain/chit";
import type { Payment, PaymentMethod } from "@/types/database";

export interface PaymentRow extends Payment {
  member_name: string;
  slot_number: number;
  group_code: string;
  group_name: string;
}

export function PaymentsManager({
  payments,
  members,
  isOwner,
}: {
  payments: PaymentRow[];
  members: QuickMemberOption[];
  isOwner: boolean;
}) {
  const router = useRouter();
  const { celebrate } = useCoinCelebration();
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [quickPayOpen, setQuickPayOpen] = useState(false);
  const [editing, setEditing] = useState<PaymentRow | null>(null);
  const [voiding, setVoiding] = useState<PaymentRow | null>(null);
  const [rejecting, setRejecting] = useState<PaymentRow | null>(null);
  const [reason, setReason] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  // Edit form state
  const [editAmount, setEditAmount] = useState("");
  const [editMethod, setEditMethod] = useState<PaymentMethod>("cash");
  const [editDate, setEditDate] = useState("");
  const [editRef, setEditRef] = useState("");
  const [editNotes, setEditNotes] = useState("");

  const pendingUpi = payments.filter((p) => p.status === "pending_confirmation");
  const filtered =
    filterStatus === "all" ? payments : payments.filter((p) => p.status === filterStatus);

  function openEdit(p: PaymentRow) {
    setEditing(p);
    setEditAmount(String(p.amount));
    setEditMethod(p.method);
    setEditDate(p.payment_date.slice(0, 10));
    setEditRef(p.reference_number ?? "");
    setEditNotes(p.notes ?? "");
  }

  async function handleConfirm(p: PaymentRow) {
    setBusyId(p.id);
    try {
      const res = await confirmPaymentAction(p.id);
      if (!res.ok) {
        toast.error(res.error ?? "Could not confirm payment.");
        return;
      }
      celebrate(Number(p.amount));
      toast.success(`Confirmed ${p.receipt_number}! Balances recalculated.`);
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleReject() {
    if (!rejecting) return;
    setBusyId(rejecting.id);
    try {
      const res = await rejectPaymentAction(rejecting.id, reason);
      if (!res.ok) {
        toast.error(res.error ?? "Failed to reject.");
        return;
      }
      toast.success("UPI submission rejected.");
      setRejecting(null);
      setReason("");
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleVoid() {
    if (!voiding) return;
    setBusyId(voiding.id);
    try {
      const res = await voidPaymentAction(voiding.id, reason);
      if (!res.ok) {
        toast.error(res.error ?? "Failed to undo payment.");
        return;
      }
      toast.success("Payment undone and balances recalculated.");
      setVoiding(null);
      setReason("");
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setBusyId(editing.id);
    try {
      const res = await updatePaymentAction(editing.id, {
        member_id: editing.member_id,
        amount: Number(editAmount),
        method: editMethod,
        payment_date: editDate,
        reference_number: editRef || null,
        notes: editNotes || null,
        target_instalment_id: editing.target_instalment_id || null,
      });
      if (!res.ok) {
        toast.error(res.error ?? "Could not update payment.");
        return;
      }
      toast.success("Payment updated & balances recalculated!");
      setEditing(null);
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold">Payments</h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Partial &amp; advance auto-allocation, owner UPI confirmation, undo &amp; printable receipts.
          </p>
        </div>
        <Button variant="gold" size="sm" onClick={() => setQuickPayOpen(true)}>
          <Plus className="h-4 w-4" />
          Record Payment
        </Button>
      </div>

      {/* Pending Owner UPI Confirmations Banner */}
      {pendingUpi.length > 0 && (
        <Card className="border-gold/70 bg-[#FDEAB8]/35 dark:bg-[#3A2B05]/35">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-gold" />
              UPI Payments Awaiting Owner Confirmation ({pendingUpi.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {pendingUpi.map((p) => (
              <div
                key={p.id}
                className="rounded-xl border border-gold/40 bg-card p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="font-bold text-sm flex items-center gap-2 flex-wrap">
                    <span>{p.member_name}</span>
                    <Badge variant="outline">{p.group_code} #{p.slot_number}</Badge>
                    <span className="tabular-money text-emerald-brand dark:text-[#5CD3A4]">
                      {formatINR(p.amount)}
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    UTR/Ref: <strong className="text-foreground">{p.reference_number || "—"}</strong> •{" "}
                    {formatDateIN(p.payment_date)} • {p.receipt_number}
                  </div>
                </div>
                {isOwner ? (
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      variant="emerald"
                      size="sm"
                      disabled={busyId === p.id}
                      onClick={() => handleConfirm(p)}
                    >
                      {busyId === p.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      Confirm
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-destructive border-destructive/30"
                      onClick={() => {
                        setRejecting(p);
                        setReason("");
                      }}
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject
                    </Button>
                  </div>
                ) : (
                  <Badge variant="gold">Owner confirmation required</Badge>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Filter pills */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: "all", label: `All (${payments.length})` },
          { key: "confirmed", label: "Confirmed" },
          { key: "pending_confirmation", label: `Pending UPI (${pendingUpi.length})` },
          { key: "voided", label: "Undone" },
          { key: "rejected", label: "Rejected" },
        ].map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilterStatus(f.key)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
              filterStatus === f.key
                ? "bg-navy text-gold border-navy dark:bg-gold dark:text-navy-deep"
                : "bg-card text-foreground border-border hover:bg-secondary"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Ledger */}
      <Card>
        <CardContent className="pt-4">
          {filtered.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">No payments found.</p>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs uppercase text-muted-foreground">
                      <th className="py-2.5 pr-3">Receipt</th>
                      <th className="py-2.5 px-3">Member</th>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Method / Ref</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 text-right">Amount</th>
                      <th className="py-2.5 pl-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filtered.map((p) => (
                      <tr key={p.id} className="hover:bg-secondary/40">
                        <td className="py-3 pr-3 font-mono text-xs font-bold">{p.receipt_number}</td>
                        <td className="py-3 px-3">
                          <Link href={`/members/${p.member_id}`} className="font-semibold hover:underline">
                            {p.member_name}
                          </Link>
                          <div className="text-[11px] text-muted-foreground">
                            {p.group_code} • Slot #{p.slot_number}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-xs tabular-money">{formatDateIN(p.payment_date)}</td>
                        <td className="py-3 px-3 text-xs">
                          <div className="font-semibold">{PAYMENT_METHOD_LABELS[p.method] ?? p.method}</div>
                          {p.reference_number && (
                            <div className="text-muted-foreground truncate max-w-[160px]">{p.reference_number}</div>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <PaymentStatusBadge status={p.status} />
                        </td>
                        <td className="py-3 px-3 text-right font-extrabold tabular-money">
                          {formatINR(p.amount)}
                          {Number(p.unallocated_amount) > 0 && (
                            <div className="text-[10px] font-semibold text-emerald-brand dark:text-[#5CD3A4]">
                              +{formatINR(p.unallocated_amount)} credit
                            </div>
                          )}
                        </td>
                        <td className="py-3 pl-3">
                          <div className="flex items-center justify-end gap-1">
                            <Link
                              href={`/payments/${p.id}/receipt`}
                              className="p-1.5 rounded-lg hover:bg-secondary"
                              title="Printable receipt"
                            >
                              <Printer className="h-3.5 w-3.5" />
                            </Link>
                            {p.status === "confirmed" && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEdit(p)}
                                  className="p-1.5 rounded-lg hover:bg-secondary cursor-pointer"
                                  title="Edit payment"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setVoiding(p);
                                    setReason("");
                                  }}
                                  className="p-1.5 rounded-lg hover:bg-secondary text-destructive cursor-pointer"
                                  title="Undo payment"
                                >
                                  <Undo2 className="h-3.5 w-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile / Tablet cards */}
              <div className="lg:hidden space-y-2.5">
                {filtered.map((p) => (
                  <div key={p.id} className="rounded-xl border border-border bg-background p-3 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-sm truncate">{p.member_name}</div>
                        <div className="text-[11px] text-muted-foreground font-mono">
                          {p.receipt_number} • {p.group_code} #{p.slot_number}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-extrabold text-sm tabular-money">{formatINR(p.amount)}</div>
                        <div className="text-[10px] text-muted-foreground">{formatDateIN(p.payment_date)}</div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <PaymentStatusBadge status={p.status} />
                        <Badge variant="outline">{PAYMENT_METHOD_LABELS[p.method] ?? p.method}</Badge>
                      </div>
                      <div className="flex items-center gap-1">
                        <Link
                          href={`/payments/${p.id}/receipt`}
                          className="rounded-lg border border-border px-2 py-1 text-[11px] font-semibold inline-flex items-center gap-1"
                        >
                          <Printer className="h-3 w-3" />
                          Receipt
                        </Link>
                        {p.status === "confirmed" && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEdit(p)}
                              className="rounded-lg border border-border p-1.5 cursor-pointer"
                              aria-label="Edit payment"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setVoiding(p);
                                setReason("");
                              }}
                              className="rounded-lg border border-destructive/30 p-1.5 text-destructive cursor-pointer"
                              aria-label="Undo payment"
                            >
                              <Undo2 className="h-3 w-3" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <QuickPayDialog
        open={quickPayOpen}
        onOpenChange={setQuickPayOpen}
        members={members}
        onSuccess={() => router.refresh()}
      />

      {/* Edit Payment Dialog */}
      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Payment {editing?.receipt_number}</DialogTitle>
            <DialogDescription>Balances across all instalments recalculate automatically.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveEdit} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="ep-amt">Amount (₹)</Label>
                <Input
                  id="ep-amt"
                  type="number"
                  min={1}
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  className="tabular-money font-bold"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ep-method">Method</Label>
                <Select
                  id="ep-method"
                  value={editMethod}
                  onChange={(e) => setEditMethod(e.target.value as PaymentMethod)}
                >
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="bank">Bank Transfer</option>
                  <option value="cheque">Cheque</option>
                  <option value="other">Other</option>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="ep-date">Date</Label>
                <Input
                  id="ep-date"
                  type="date"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ep-ref">Reference / UTR</Label>
                <Input id="ep-ref" value={editRef} onChange={(e) => setEditRef(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ep-notes">Notes</Label>
              <Textarea id="ep-notes" rows={2} value={editNotes} onChange={(e) => setEditNotes(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
              <Button type="submit" variant="gold" disabled={busyId === editing?.id}>
                Save &amp; Recalculate
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Undo / Void Confirmation Dialog */}
      <Dialog open={Boolean(voiding)} onOpenChange={(o) => !o && setVoiding(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Undo Payment?</DialogTitle>
            <DialogDescription>
              This marks <strong>{voiding?.receipt_number}</strong> ({formatINR(voiding?.amount)}) as undone
              in the audit log and recalculates balances. It is never silently deleted.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="void-reason">Reason</Label>
            <Input
              id="void-reason"
              placeholder="e.g. Entered wrong member"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setVoiding(null)}>Cancel</Button>
            <Button variant="destructive" onClick={handleVoid} disabled={busyId === voiding?.id}>
              Confirm Undo
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Reject UPI Dialog */}
      <Dialog open={Boolean(rejecting)} onOpenChange={(o) => !o && setRejecting(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Reject UPI Submission?</DialogTitle>
            <DialogDescription>
              The amount ({formatINR(rejecting?.amount)}) will NOT count toward the member&apos;s balance.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="rej-reason">Reason shown in audit log</Label>
            <Input
              id="rej-reason"
              placeholder="e.g. UTR not found in bank statement"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRejecting(null)}>Cancel</Button>
            <Button variant="destructive" onClick={handleReject} disabled={busyId === rejecting?.id}>
              Reject Payment
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
