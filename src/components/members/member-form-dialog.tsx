"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { memberSchema } from "@/lib/validation/schemas";
import { createMemberAction, updateMemberAction } from "@/lib/actions/members";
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
import type { Group, Member } from "@/types/database";

type MemberFormInput = z.input<typeof memberSchema>;
type MemberFormValues = z.infer<typeof memberSchema>;

export function MemberFormDialog({
  open,
  onOpenChange,
  groups,
  defaultGroupId,
  takenSlots = [],
  member,
  isOwner = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  groups: Pick<Group, "id" | "name" | "code" | "max_members">[];
  defaultGroupId?: string;
  takenSlots?: number[];
  member?: Member | null;
  isOwner?: boolean;
}) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);

  const initialGroupId = member?.group_id ?? defaultGroupId ?? groups[0]?.id ?? "";
  const activeGroupObj = groups.find((g) => g.id === initialGroupId);
  const firstFreeSlot =
    Array.from({ length: activeGroupObj?.max_members ?? 20 }, (_, i) => i + 1).find(
      (s) => !takenSlots.includes(s)
    ) ?? 1;

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<MemberFormInput, unknown, MemberFormValues>({
    resolver: zodResolver(memberSchema),
    defaultValues: member
      ? {
          group_id: member.group_id,
          slot_number: member.slot_number,
          name: member.name,
          phone: member.phone,
          whatsapp: member.whatsapp ?? "",
          email: member.email ?? "",
          address: member.address ?? "",
          nominee_name: member.nominee_name ?? "",
          nominee_relation: member.nominee_relation ?? "",
          nominee_phone: member.nominee_phone ?? "",
          guarantor_name: member.guarantor_name ?? "",
          guarantor_phone: member.guarantor_phone ?? "",
          guarantor_address: member.guarantor_address ?? "",
          preferred_language: member.preferred_language,
          notes: member.notes ?? "",
          create_portal_login: false,
          portal_password: "",
        }
      : {
          group_id: initialGroupId,
          slot_number: firstFreeSlot,
          name: "",
          phone: "",
          whatsapp: "",
          email: "",
          address: "",
          nominee_name: "",
          nominee_relation: "",
          nominee_phone: "",
          guarantor_name: "",
          guarantor_phone: "",
          guarantor_address: "",
          preferred_language: "en",
          notes: "",
          create_portal_login: false,
          portal_password: "",
        },
  });

  const createLogin = watch("create_portal_login");

  async function onSubmit(values: MemberFormValues) {
    setSubmitting(true);
    try {
      const res = member
        ? await updateMemberAction(member.id, values)
        : await createMemberAction(values);

      if (!res.ok) {
        toast.error(res.error ?? "Failed to save member.");
        return;
      }

      toast.success(
        member
          ? "Member updated!"
          : "Member enrolled! 20 instalments automatically created."
      );
      onOpenChange(false);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{member ? "Edit Member" : "Enroll New Member"}</DialogTitle>
          <DialogDescription>
            {member
              ? "Update member, nominee, and guarantor details."
              : "Enrolling automatically generates all 20 monthly instalments with short-month safety."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="m-group">Chit Group</Label>
              <Select id="m-group" {...register("group_id")} disabled={Boolean(member)}>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} ({g.code})
                  </option>
                ))}
              </Select>
              {errors.group_id && <p className="text-xs text-destructive">{errors.group_id.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="m-slot">Slot Number (1–20)</Label>
              <Input id="m-slot" type="number" min={1} max={120} {...register("slot_number")} />
              {errors.slot_number && <p className="text-xs text-destructive">{errors.slot_number.message}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="m-name">Full Name</Label>
              <Input id="m-name" placeholder="Karthik Sundaram" {...register("name")} />
              {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="m-lang">Reminder Language</Label>
              <Select id="m-lang" {...register("preferred_language")}>
                <option value="en">English</option>
                <option value="ta">தமிழ் (Tamil)</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="m-phone">Phone Number</Label>
              <Input id="m-phone" placeholder="9876543210" {...register("phone")} />
              {errors.phone && <p className="text-xs text-destructive">{errors.phone.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="m-wa">WhatsApp Number</Label>
              <Input id="m-wa" placeholder="Same as phone if blank" {...register("whatsapp")} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="m-email">Email (required for portal login)</Label>
              <Input id="m-email" type="email" placeholder="member@example.com" {...register("email")} />
              {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="m-addr">Address</Label>
              <Textarea id="m-addr" rows={2} placeholder="Door no, Street, City, PIN" {...register("address")} />
            </div>
          </div>

          <div className="border-t border-border pt-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-3 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Nominee Details
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="m-nom">Nominee Name</Label>
              <Input id="m-nom" {...register("nominee_name")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="m-rel">Relation</Label>
              <Input id="m-rel" placeholder="Spouse / Son / Daughter" {...register("nominee_relation")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="m-nom-ph">Nominee Phone</Label>
              <Input id="m-nom-ph" {...register("nominee_phone")} />
            </div>
          </div>

          <div className="border-t border-border pt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Guarantor Details
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="m-gname">Guarantor Name</Label>
              <Input id="m-gname" {...register("guarantor_name")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="m-gph">Guarantor Phone</Label>
              <Input id="m-gph" {...register("guarantor_phone")} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="m-gaddr">Guarantor Address</Label>
              <Input id="m-gaddr" {...register("guarantor_address")} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="m-notes">Notes</Label>
            <Textarea id="m-notes" rows={2} placeholder="Internal notes..." {...register("notes")} />
          </div>

          {!member && isOwner && (
            <div className="rounded-xl border border-gold/40 bg-secondary/50 p-3 space-y-2">
              <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                <input type="checkbox" {...register("create_portal_login")} className="rounded" />
                <KeyRound className="h-3.5 w-3.5 text-gold" />
                Create separate Member Portal login right now
              </label>
              {createLogin && (
                <div className="space-y-1.5 pt-1">
                  <Label htmlFor="m-pwd">Temporary Password (min 8 chars)</Label>
                  <Input id="m-pwd" type="password" {...register("portal_password")} />
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="gold" disabled={submitting}>
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {member ? "Save Member" : "Enroll & Create 20 Instalments"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
