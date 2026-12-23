"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { liftSchema } from "@/lib/validation/schemas";
import type { ActionResult } from "./groups";

export async function recordLiftAction(
  input: unknown
): Promise<ActionResult<{ updated_instalments: number; flagged_paid_instalments: number }>> {
  const parsed = liftSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid lift details" };
  }

  const supabase = await createServerSupabaseClient();
  const v = parsed.data;

  const { data, error } = await supabase.rpc("record_lift", {
    p_group_id: v.group_id,
    p_member_id: v.member_id,
    p_month_number: v.month_number,
    p_lift_date: v.lift_date,
    p_paid_out_amount: v.paid_out_amount,
    p_payout_method: v.payout_method || null,
    p_payout_reference: v.payout_reference || null,
    p_payout_date: v.payout_date || null,
    p_notes: v.notes || null,
  });

  if (error) {
    if (error.code === "23505") {
      return {
        ok: false,
        error: "Either this month already has a lift in this group, or this member has already lifted.",
      };
    }
    return { ok: false, error: error.message };
  }

  revalidatePath("/");
  revalidatePath("/lifts");
  revalidatePath(`/groups/${v.group_id}`);
  revalidatePath(`/members/${v.member_id}`);
  revalidatePath("/reports");
  revalidatePath("/portal");
  return {
    ok: true,
    data: {
      updated_instalments: Number((data as Record<string, unknown>)?.updated_instalments ?? 0),
      flagged_paid_instalments: Number((data as Record<string, unknown>)?.flagged_paid_instalments ?? 0),
    },
  };
}

export async function updateLiftPayoutAction(params: {
  liftId: string;
  payoutAmount: number;
  paidOutAmount: number;
  payoutMethod: "cash" | "upi" | "bank" | "cheque" | "other" | null;
  payoutReference: string | null;
  payoutDate: string | null;
  notes: string | null;
}): Promise<ActionResult> {
  const supabase = await createServerSupabaseClient();
  const paid = Math.max(0, Math.min(params.paidOutAmount, params.payoutAmount));
  const status = paid >= params.payoutAmount ? "paid" : paid > 0 ? "partial" : "pending";

  const { error } = await supabase
    .from("lifts")
    .update({
      paid_out_amount: paid,
      payout_status: status,
      payout_method: params.payoutMethod,
      payout_reference: params.payoutReference || null,
      payout_date: params.payoutDate || null,
      notes: params.notes || null,
    })
    .eq("id", params.liftId);

  if (error) return { ok: false, error: error.message };

  revalidatePath("/lifts");
  revalidatePath("/");
  revalidatePath("/reports");
  revalidatePath("/portal");
  return { ok: true };
}

export async function applyPostLiftAdjustmentAction(instalmentId: string): Promise<ActionResult> {
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.rpc("apply_post_lift_adjustment", {
    p_instalment_id: instalmentId,
  });

  if (error) return { ok: false, error: error.message };

  revalidatePath("/lifts");
  revalidatePath("/members");
  revalidatePath("/today");
  revalidatePath("/reports");
  return { ok: true };
}

export async function reverseLiftAction(liftId: string, reason: string): Promise<ActionResult> {
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.rpc("reverse_lift", {
    p_lift_id: liftId,
    p_reason: reason || "Reversed by owner",
  });

  if (error) return { ok: false, error: error.message };

  revalidatePath("/");
  revalidatePath("/lifts");
  revalidatePath("/groups");
  revalidatePath("/members");
  revalidatePath("/reports");
  return { ok: true };
}
