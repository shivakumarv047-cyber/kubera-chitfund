"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { IndianRupee, Pencil, Trash2, KeyRound, MessageCircle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { MemberFormDialog } from "./member-form-dialog";
import { MemberPassbook } from "./member-passbook";
import { QuickPayDialog } from "@/components/payments/quick-pay-dialog";
import { createMemberPortalLoginAction, deleteMemberAction } from "@/lib/actions/members";
import { applyPostLiftAdjustmentAction } from "@/lib/actions/lifts";
import { logReminderAction } from "@/lib/actions/reminders";
import { buildWhatsAppReminderMessage, buildWhatsAppUrl, deriveReminderCategory } from "@/lib/domain/chit";
import type { Group, Instalment, Member } from "@/types/database";

export function MemberDetailClient({
  member,
  group,
  instalments,
  liftMonth,
  isOwner,
}: {
  member: Member;
  group: Group;
  instalments: Instalment[];
  liftMonth: number | null;
  isOwner: boolean;
}) {
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [portalOpen, setPortalOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [payInst, setPayInst] = useState<Instalment | null>(null);
  const [busy, setBusy] = useState(false);
  const [portalEmail, setPortalEmail] = useState(member.email ?? "");
  const [portalPassword, setPortalPassword] = useState("");

  async function handleDelete() {
    setBusy(true);
    try {
      const res = await deleteMemberAction(member.id, group.id);
      if (!res.ok) {
        toast.error(res.error ?? "Failed to delete member.");
        return;
      }
      toast.success("Member deleted.");
      router.push(`/groups/${group.id}`);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleCreatePortal(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await createMemberPortalLoginAction({
        memberId: member.id,
        email: portalEmail,
        password: portalPassword,
        name: member.name,
        phone: member.phone,
        language: member.preferred_language,
      });
      if (!res.ok) {
        toast.error(res.error ?? "Failed to create portal login.");
        return;
      }
      toast.success("Member portal login created!");
      setPortalOpen(false);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleApplyAdjustment(inst: Instalment) {
    const res = await applyPostLiftAdjustmentAction(inst.id);
    if (!res.ok) {
      toast.error(res.error ?? "Failed to apply adjustment.");
      return;
    }
    toast.success(`Adjusted Month ${inst.month_number} to post-lift rate.`);
    router.refresh();
  }

  async function handleWhatsApp(lang: "en" | "ta") {
    const nextUnpaid = [...instalments]
      .sort((a, b) => a.month_number - b.month_number)
      .find((i) => i.status !== "paid");
    if (!nextUnpaid) {
      toast.info("All instalments are paid!");
      return;
    }
    const amt = Math.max(0, Number(nextUnpaid.due_amount) - Number(nextUnpaid.paid_amount));
    const category = deriveReminderCategory(nextUnpaid.due_date) ?? "custom";
    const msg = buildWhatsAppReminderMessage({
      memberName: member.name,
      groupName: group.name,
      monthNumber: nextUnpaid.month_number,
      amountDue: amt,
      dueDate: nextUnpaid.due_date,
      category,
      language: lang,
    });
    const phone = member.whatsapp || member.phone;
    await logReminderAction({
      groupId: group.id,
      memberId: member.id,
      instalmentId: nextUnpaid.id,
      category,
      language: lang,
      message: msg,
      whatsappNumber: phone,
    });
    window.open(buildWhatsAppUrl(phone, msg), "_blank", "noopener,noreferrer");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        <Button
          variant="gold"
          size="sm"
          onClick={() => {
            setPayInst(null);
            setPayOpen(true);
          }}
        >
          <IndianRupee className="h-3.5 w-3.5" />
          Record Payment
        </Button>
        <Button variant="emerald" size="sm" onClick={() => handleWhatsApp(member.preferred_language)}>
          <MessageCircle className="h-3.5 w-3.5" />
          WhatsApp ({member.preferred_language === "ta" ? "தமிழ்" : "EN"})
        </Button>
        <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
          <Pencil className="h-3.5 w-3.5" />
          Edit
        </Button>
        {isOwner && !member.auth_user_id && (
          <Button variant="outline" size="sm" onClick={() => setPortalOpen(true)}>
            <KeyRound className="h-3.5 w-3.5" />
            Create Portal Login
          </Button>
        )}
        {isOwner && (
          <Button
            variant="outline"
            size="sm"
            className="text-destructive border-destructive/30"
            onClick={() => setDeleteOpen(true)}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </Button>
        )}
      </div>

      <MemberPassbook
        instalments={instalments}
        liftMonth={liftMonth}
        canRecordPayment
        canApplyAdjustment={isOwner}
        onPayInstalment={(inst) => {
          setPayInst(inst);
          setPayOpen(true);
        }}
        onApplyAdjustment={handleApplyAdjustment}
      />

      <MemberFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        groups={[group]}
        member={member}
        isOwner={isOwner}
      />

      <QuickPayDialog
        open={payOpen}
        onOpenChange={setPayOpen}
        members={[
          {
            id: member.id,
            name: member.name,
            slot_number: member.slot_number,
            group_code: group.code,
            group_name: group.name,
          },
        ]}
        defaultMemberId={member.id}
        defaultInstalmentId={payInst?.id}
        defaultAmount={
          payInst ? Math.max(1, Number(payInst.due_amount) - Number(payInst.paid_amount)) : liftMonth ? Number(group.post_lift_instalment) : Number(group.base_instalment)
        }
        onSuccess={() => router.refresh()}
      />

      <Dialog open={portalOpen} onOpenChange={setPortalOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Create Member Login</DialogTitle>
            <DialogDescription>
              Allows {member.name} to view ONLY their own passbook, receipts, and lift status.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreatePortal} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="p-email">Email</Label>
              <Input
                id="p-email"
                type="email"
                value={portalEmail}
                onChange={(e) => setPortalEmail(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="p-pwd">Password (min 8 chars)</Label>
              <Input
                id="p-pwd"
                type="password"
                minLength={8}
                value={portalPassword}
                onChange={(e) => setPortalPassword(e.target.value)}
                required
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setPortalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="gold" disabled={busy}>
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                Create Account
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete Member?</DialogTitle>
            <DialogDescription>
              This permanently removes <strong>{member.name}</strong> and their 20 instalments &amp; payments.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDeleteOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              Confirm Delete
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
