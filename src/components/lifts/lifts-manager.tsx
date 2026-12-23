"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Trophy, Plus, ShieldAlert, Loader2, Pencil, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { PayoutStatusBadge } from "@/components/ui/status-badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  applyPostLiftAdjustmentAction,
  recordLiftAction,
  reverseLiftAction,
  updateLiftPayoutAction,
} from "@/lib/actions/lifts";
import {
  computePayoutAmount,
  formatDateIN,
  formatINR,
  getTodayIso,
} from "@/lib/domain/chit";
import type { Group, Lift, Member, PaymentMethod } from "@/types/database";

export interface LiftRow extends Lift {
  group_name: string;
  group_code: string;
  member_name: string;
  slot_number: number;
}

export interface FlaggedInstalment {
  id: string;
  month_number: number;
  due_amount: number;
  paid_amount: number;
  post_lift_difference: number;
  member_name: string;
  group_code: string;
}

export function LiftsManager({
  groups,
  members,
  lifts,
  flaggedInstalments,
  isOwner,
}: {
  groups: Group[];
  members: Member[];
  lifts: LiftRow[];
  flaggedInstalments: FlaggedInstalment[];
  isOwner: boolean;
}) {
  const router = useRouter();
  const [recordOpen, setRecordOpen] = useState(false);
  const [editing, setEditing] = useState<LiftRow | null>(null);
  const [reversing, setReversing] = useState<LiftRow | null>(null);
  const [busy, setBusy] = useState(false);

  // Record lift form
  const [groupId, setGroupId] = useState(groups[0]?.id ?? "");
  const [memberId, setMemberId] = useState("");
  const [monthNumber, setMonthNumber] = useState(1);
  const [liftDate, setLiftDate] = useState(getTodayIso());
  const [paidOut, setPaidOut] = useState("0");
  const [method, setMethod] = useState<PaymentMethod>("bank");
  const [ref, setRef] = useState("");
  const [notes, setNotes] = useState("");

  // Edit payout form
  const [editPaidOut, setEditPaidOut] = useState("0");
  const [editMethod, setEditMethod] = useState<PaymentMethod>("bank");
  const [editRef, setEditRef] = useState("");
  const [editDate, setEditDate] = useState(getTodayIso());
  const [editNotes, setEditNotes] = useState("");

  const activeGroup = groups.find((g) => g.id === groupId);
  const liftedMemberIds = new Set(lifts.map((l) => l.member_id));
  const liftedMonthsForGroup = new Set(
    lifts.filter((l) => l.group_id === groupId).map((l) => l.month_number)
  );

  const eligibleMembers = useMemo(
    () => members.filter((m) => m.group_id === groupId && !liftedMemberIds.has(m.id)),
    [members, groupId, liftedMemberIds]
  );

  const previewPayout = activeGroup
    ? computePayoutAmount(monthNumber, Number(activeGroup.base_payout), Number(activeGroup.payout_increment))
    : 95000;

  async function handleRecord(e: React.FormEvent) {
    e.preventDefault();
    if (!groupId || !memberId) {
      toast.error("Select both group and member.");
      return;
    }
    setBusy(true);
    try {
      const res = await recordLiftAction({
        group_id: groupId,
        member_id: memberId,
        month_number: monthNumber,
        lift_date: liftDate,
        paid_out_amount: Number(paidOut || 0),
        payout_method: method,
        payout_reference: ref || null,
        payout_date: Number(paidOut) > 0 ? liftDate : null,
        notes: notes || null,
      });
      if (!res.ok) {
        toast.error(res.error ?? "Could not record lift.");
        return;
      }
      const flagged = res.data?.flagged_paid_instalments ?? 0;
      toast.success(
        flagged > 0
          ? `Lift recorded! ${res.data?.updated_instalments} future instalments set to ₹6,000. ${flagged} already-paid instalment(s) flagged for review.`
          : `Lift recorded! ${res.data?.updated_instalments} future instalments updated to ₹6,000.`
      );
      setRecordOpen(false);
      setMemberId("");
      setPaidOut("0");
      setRef("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdatePayout(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setBusy(true);
    try {
      const res = await updateLiftPayoutAction({
        liftId: editing.id,
        payoutAmount: Number(editing.payout_amount),
        paidOutAmount: Number(editPaidOut),
        payoutMethod: editMethod,
        payoutReference: editRef || null,
        payoutDate: Number(editPaidOut) > 0 ? editDate : null,
        notes: editNotes || null,
      });
      if (!res.ok) {
        toast.error(res.error ?? "Failed to update payout.");
        return;
      }
      toast.success("Payout updated!");
      setEditing(null);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleApplyAdjustment(instId: string) {
    setBusy(true);
    try {
      const res = await applyPostLiftAdjustmentAction(instId);
      if (!res.ok) {
        toast.error(res.error ?? "Could not apply adjustment.");
        return;
      }
      toast.success("Post-lift ₹1,000 adjustment applied!");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleReverse() {
    if (!reversing) return;
    setBusy(true);
    try {
      const res = await reverseLiftAction(reversing.id, "Reversed from Lifts page");
      if (!res.ok) {
        toast.error(res.error ?? "Could not reverse lift.");
        return;
      }
      toast.success("Lift reversed and future instalments restored.");
      setReversing(null);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold">Lifts &amp; Payouts</h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Month 1 = ₹95,000, rising ₹1,000 monthly to Month 20 = ₹1,14,000. One lift per month &amp; per member.
          </p>
        </div>
        {isOwner && (
          <Button variant="gold" size="sm" onClick={() => setRecordOpen(true)} disabled={groups.length === 0}>
            <Plus className="h-4 w-4" />
            Record Lift
          </Button>
        )}
      </div>

      {/* Flagged Already-Paid Post-Lift Review Queue */}
      {flaggedInstalments.length > 0 && (
        <Card className="border-coral/50 bg-[#FDECE9]/50 dark:bg-[#3B1712]/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2 text-[#A62D1B] dark:text-[#FF9585]">
              <ShieldAlert className="h-5 w-5" />
              Post-Lift Review Needed ({flaggedInstalments.length})
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              These instalments were already paid in advance before the member lifted, so we did NOT silently alter them.
            </p>
          </CardHeader>
          <CardContent className="space-y-2">
            {flaggedInstalments.map((f) => (
              <div
                key={f.id}
                className="rounded-xl border border-coral/30 bg-card p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="text-xs">
                  <span className="font-bold text-sm">{f.member_name}</span> ({f.group_code}) •{" "}
                  <strong>Month {f.month_number}</strong> already paid {formatINR(f.paid_amount)}. Difference:{" "}
                  <strong className="text-coral">+{formatINR(f.post_lift_difference)}</strong>
                </div>
                {isOwner && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() => handleApplyAdjustment(f.id)}
                  >
                    Apply +{formatINR(f.post_lift_difference)} Adjustment
                  </Button>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Lifts Table / Cards */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle>Recorded Lifts ({lifts.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {lifts.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              No lifts recorded yet.
            </p>
          ) : (
            <>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs uppercase text-muted-foreground">
                      <th className="py-2.5 pr-3">Group / Month</th>
                      <th className="py-2.5 px-3">Member</th>
                      <th className="py-2.5 px-3">Lift Date</th>
                      <th className="py-2.5 px-3 text-right">Payout</th>
                      <th className="py-2.5 px-3 text-right">Paid Out</th>
                      <th className="py-2.5 px-3">Status</th>
                      {isOwner && <th className="py-2.5 pl-3 text-right">Actions</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {lifts.map((l) => (
                      <tr key={l.id} className="hover:bg-secondary/40">
                        <td className="py-3 pr-3 font-semibold">
                          <span className="text-gold">{l.group_code}</span> • Month {l.month_number}
                        </td>
                        <td className="py-3 px-3 font-semibold">
                          {l.member_name} <span className="text-xs text-muted-foreground">(#{l.slot_number})</span>
                        </td>
                        <td className="py-3 px-3 text-xs">{formatDateIN(l.lift_date)}</td>
                        <td className="py-3 px-3 text-right font-bold tabular-money">{formatINR(l.payout_amount)}</td>
                        <td className="py-3 px-3 text-right font-bold tabular-money text-emerald-brand dark:text-[#5CD3A4]">
                          {formatINR(l.paid_out_amount)}
                        </td>
                        <td className="py-3 px-3"><PayoutStatusBadge status={l.payout_status} /></td>
                        {isOwner && (
                          <td className="py-3 pl-3">
                            <div className="flex justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditing(l);
                                  setEditPaidOut(String(l.paid_out_amount));
                                  setEditMethod((l.payout_method as PaymentMethod) || "bank");
                                  setEditRef(l.payout_reference ?? "");
                                  setEditDate(l.payout_date?.slice(0, 10) ?? getTodayIso());
                                  setEditNotes(l.notes ?? "");
                                }}
                                className="p-1.5 rounded-lg hover:bg-secondary cursor-pointer"
                                title="Update payout"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setReversing(l)}
                                className="p-1.5 rounded-lg hover:bg-secondary text-destructive cursor-pointer"
                                title="Reverse lift"
                              >
                                <Undo2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="md:hidden space-y-2.5">
                {lifts.map((l) => (
                  <div key={l.id} className="rounded-xl border border-border bg-background p-3 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-sm">{l.member_name}</div>
                        <div className="text-xs text-muted-foreground">
                          <span className="text-gold font-bold">{l.group_code}</span> • Month {l.month_number} •{" "}
                          {formatDateIN(l.lift_date)}
                        </div>
                      </div>
                      <PayoutStatusBadge status={l.payout_status} />
                    </div>
                    <div className="flex items-center justify-between text-xs pt-1.5 border-t border-border tabular-money">
                      <span>Payout: <strong>{formatINR(l.payout_amount)}</strong></span>
                      <span className="text-emerald-brand dark:text-[#5CD3A4] font-bold">
                        Paid: {formatINR(l.paid_out_amount)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Payout Schedule Reference */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Trophy className="h-4 w-4 text-gold" />
            Standard 20-Month Payout Chart
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2">
            {Array.from({ length: 20 }, (_, i) => i + 1).map((m) => (
              <div key={m} className="rounded-xl border border-border bg-secondary/40 px-3 py-2 text-center">
                <div className="text-[10px] font-bold text-muted-foreground">Month {m}</div>
                <div className="text-xs font-extrabold tabular-money text-foreground">
                  {formatINR(computePayoutAmount(m))}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Record Lift Dialog */}
      <Dialog open={recordOpen} onOpenChange={setRecordOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Record Monthly Lift</DialogTitle>
            <DialogDescription>
              Unpaid instalments after this month automatically rise to ₹6,000. Already-paid instalments are flagged instead of silently changed.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleRecord} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="l-group">Group</Label>
              <Select id="l-group" value={groupId} onChange={(e) => setGroupId(e.target.value)}>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>{g.name} ({g.code})</option>
                ))}
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="l-month">Lift Month</Label>
                <Select
                  id="l-month"
                  value={monthNumber}
                  onChange={(e) => setMonthNumber(Number(e.target.value))}
                >
                  {Array.from({ length: activeGroup?.duration_months ?? 20 }, (_, i) => i + 1).map((m) => (
                    <option key={m} value={m} disabled={liftedMonthsForGroup.has(m)}>
                      Month {m} {liftedMonthsForGroup.has(m) ? "(Lifted)" : ""}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="l-date">Lift Date</Label>
                <Input id="l-date" type="date" value={liftDate} onChange={(e) => setLiftDate(e.target.value)} required />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="l-member">Member (only non-lifted)</Label>
              <Select id="l-member" value={memberId} onChange={(e) => setMemberId(e.target.value)} required>
                <option value="">Select member...</option>
                {eligibleMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} (Slot #{m.slot_number})
                  </option>
                ))}
              </Select>
            </div>
            <div className="rounded-xl bg-secondary/70 border border-gold/40 p-3 flex items-center justify-between">
              <span className="text-xs font-semibold">Calculated Payout</span>
              <span className="text-lg font-extrabold tabular-money text-navy dark:text-gold">
                {formatINR(previewPayout)}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="l-paid">Paid Out Now (₹)</Label>
                <Input
                  id="l-paid"
                  type="number"
                  min={0}
                  max={previewPayout}
                  value={paidOut}
                  onChange={(e) => setPaidOut(e.target.value)}
                  className="tabular-money"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="l-method">Method</Label>
                <Select id="l-method" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
                  <option value="bank">Bank Transfer</option>
                  <option value="cheque">Cheque</option>
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="other">Other</option>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="l-ref">Payout Reference</Label>
              <Input id="l-ref" value={ref} onChange={(e) => setRef(e.target.value)} placeholder="NEFT / Cheque no." />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="l-notes">Notes</Label>
              <Textarea id="l-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            <Button type="submit" variant="gold" className="w-full" disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              Confirm Lift &amp; Recalculate
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Payout Dialog */}
      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Update Payout</DialogTitle>
            <DialogDescription>
              {editing?.member_name} • Target payout {formatINR(editing?.payout_amount)}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpdatePayout} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="epay-amt">Paid Out Amount (₹)</Label>
              <Input
                id="epay-amt"
                type="number"
                min={0}
                max={Number(editing?.payout_amount ?? 0)}
                value={editPaidOut}
                onChange={(e) => setEditPaidOut(e.target.value)}
                className="tabular-money font-bold"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="epay-method">Method</Label>
                <Select id="epay-method" value={editMethod} onChange={(e) => setEditMethod(e.target.value as PaymentMethod)}>
                  <option value="bank">Bank</option>
                  <option value="cheque">Cheque</option>
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="other">Other</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="epay-date">Payout Date</Label>
                <Input id="epay-date" type="date" value={editDate} onChange={(e) => setEditDate(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="epay-ref">Reference</Label>
              <Input id="epay-ref" value={editRef} onChange={(e) => setEditRef(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
              <Button type="submit" variant="gold" disabled={busy}>Save Payout</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Reverse Lift Dialog */}
      <Dialog open={Boolean(reversing)} onOpenChange={(o) => !o && setReversing(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Reverse Lift?</DialogTitle>
            <DialogDescription>
              Reverses Month {reversing?.month_number} lift for <strong>{reversing?.member_name}</strong> and restores
              post-lift instalments back to ₹5,000.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setReversing(null)}>Cancel</Button>
            <Button variant="destructive" onClick={handleReverse} disabled={busy}>Confirm Reverse</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
