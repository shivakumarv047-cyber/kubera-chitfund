"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, Calendar } from "lucide-react";
import { toast } from "sonner";
import { groupSchema } from "@/lib/validation/schemas";
import { createGroupAction, updateGroupAction } from "@/lib/actions/groups";
import { computeDueDate, formatDateIN, getTodayIso } from "@/lib/domain/chit";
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
import type { Group } from "@/types/database";

type GroupFormInput = z.input<typeof groupSchema>;
type GroupFormValues = z.infer<typeof groupSchema>;

export function GroupFormDialog({
  open,
  onOpenChange,
  group,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  group?: Group | null;
}) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<GroupFormInput, unknown, GroupFormValues>({
    resolver: zodResolver(groupSchema),
    defaultValues: group
      ? {
          code: group.code,
          name: group.name,
          chit_amount: Number(group.chit_amount),
          duration_months: group.duration_months,
          max_members: group.max_members,
          base_instalment: Number(group.base_instalment),
          post_lift_instalment: Number(group.post_lift_instalment),
          base_payout: Number(group.base_payout),
          payout_increment: Number(group.payout_increment),
          start_date: group.start_date.slice(0, 10),
          due_day: group.due_day,
          status: group.status,
          notes: group.notes ?? "",
        }
      : {
          code: "KCF-",
          name: "",
          chit_amount: 100000,
          duration_months: 20,
          max_members: 20,
          base_instalment: 5000,
          post_lift_instalment: 6000,
          base_payout: 95000,
          payout_increment: 1000,
          start_date: getTodayIso(),
          due_day: 10,
          status: "active",
          notes: "",
        },
  });

  const startDate = watch("start_date");
  const dueDay = watch("due_day");

  const previewDates = useMemo(() => {
    try {
      if (!startDate || !dueDay || dueDay < 1 || dueDay > 31) return [];
      return [1, 2, 3, 4, 20].map((m) => ({
        month: m,
        date: computeDueDate(startDate, Number(dueDay), m),
      }));
    } catch {
      return [];
    }
  }, [startDate, dueDay]);

  async function onSubmit(values: GroupFormValues) {
    setSubmitting(true);
    try {
      const res = group
        ? await updateGroupAction(group.id, values)
        : await createGroupAction(values);

      if (!res.ok) {
        toast.error(res.error ?? "Could not save group.");
        return;
      }

      toast.success(group ? "Group updated!" : "Chit group created!");
      onOpenChange(false);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{group ? "Edit Chit Group" : "New Chit Group"}</DialogTitle>
          <DialogDescription>
            Standard scheme: ₹1,00,000 • 20 months • ₹5,000 pre-lift • ₹6,000 post-lift • ₹95k→₹1.14L payout.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="g-code">Group Code</Label>
              <Input id="g-code" placeholder="KCF-A1" {...register("code")} />
              {errors.code && <p className="text-xs text-destructive">{errors.code.message}</p>}
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="g-name">Group Name</Label>
              <Input id="g-name" placeholder="Lakshmi Gold Series A" {...register("name")} />
              {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="g-start">Start Date</Label>
              <Input id="g-start" type="date" {...register("start_date")} />
              {errors.start_date && <p className="text-xs text-destructive">{errors.start_date.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="g-due">Due Day (1–31)</Label>
              <Input id="g-due" type="number" min={1} max={31} {...register("due_day")} />
              {errors.due_day && <p className="text-xs text-destructive">{errors.due_day.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="g-status">Status</Label>
              <Select id="g-status" {...register("status")}>
                <option value="active">Active</option>
                <option value="completed">Completed</option>
                <option value="archived">Archived</option>
              </Select>
            </div>
          </div>

          {previewDates.length > 0 && (
            <div className="rounded-xl border border-gold/40 bg-secondary/50 p-3 text-xs space-y-1.5">
              <div className="font-bold flex items-center gap-1.5 text-foreground">
                <Calendar className="h-3.5 w-3.5 text-gold" />
                Due Date Preview (auto-clamps 29–31 in shorter months)
              </div>
              <div className="flex flex-wrap gap-2">
                {previewDates.map((p) => (
                  <span
                    key={p.month}
                    className="rounded-lg bg-card border border-border px-2 py-1 tabular-money"
                  >
                    <strong>M{p.month}:</strong> {formatDateIN(p.date)}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="g-chit">Chit Amount (₹)</Label>
              <Input id="g-chit" type="number" {...register("chit_amount")} className="tabular-money" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="g-dur">Months</Label>
              <Input id="g-dur" type="number" {...register("duration_months")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="g-mem">Max Members</Label>
              <Input id="g-mem" type="number" {...register("max_members")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="g-base">Pre-Lift (₹)</Label>
              <Input id="g-base" type="number" {...register("base_instalment")} className="tabular-money" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="g-post">Post-Lift (₹)</Label>
              <Input id="g-post" type="number" {...register("post_lift_instalment")} className="tabular-money" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="g-payout">Month 1 Payout (₹)</Label>
              <Input id="g-payout" type="number" {...register("base_payout")} className="tabular-money" />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="g-notes">Notes</Label>
            <Textarea id="g-notes" rows={2} placeholder="Optional group notes..." {...register("notes")} />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="gold" disabled={submitting}>
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {group ? "Save Changes" : "Create Group"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
