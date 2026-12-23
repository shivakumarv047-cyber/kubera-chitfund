"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { paymentSchema, memberUpiPaymentSchema } from "@/lib/validation/schemas";
import type { ActionResult } from "./groups";
import type { Payment } from "@/types/database";

export async function recordPaymentAction(input: unknown): Promise<ActionResult<Payment>> {
  const parsed = paymentSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid payment details" };
  }

  const supabase = await createServerSupabaseClient();
  const v = parsed.data;

  const { data, error } = await supabase.rpc("record_payment", {
    p_member_id: v.member_id,
    p_amount: v.amount,
    p_method: v.method,
    p_payment_date: v.payment_date,
    p_reference_number: v.reference_number || null,
    p_notes: v.notes || null,
    p_target_instalment_id: v.target_instalment_id || null,
  });

  if (error) return { ok: false, error: error.message };

  revalidatePath("/");
  revalidatePath("/today");
  revalidatePath("/payments");
  revalidatePath("/members");
  revalidatePath(`/members/${v.member_id}`);
  revalidatePath("/groups");
  revalidatePath("/reports");
  return { ok: true, data: data as Payment };
}

export async function submitMemberUpiPaymentAction(input: unknown): Promise<ActionResult<Payment>> {
  const parsed = memberUpiPaymentSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid UPI details" };
  }

  const supabase = await createServerSupabaseClient();
  const v = parsed.data;

  const { data, error } = await supabase.rpc("record_payment", {
    p_member_id: v.member_id,
    p_amount: v.amount,
    p_method: "upi",
    p_payment_date: v.payment_date,
    p_reference_number: v.reference_number,
    p_notes: v.notes || null,
    p_target_instalment_id: v.target_instalment_id || null,
  });

  if (error) return { ok: false, error: error.message };

  revalidatePath("/portal");
  revalidatePath("/portal/pay");
  revalidatePath("/payments");
  return { ok: true, data: data as Payment };
}

export async function confirmPaymentAction(paymentId: string): Promise<ActionResult<Payment>> {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("confirm_payment", { p_payment_id: paymentId });

  if (error) return { ok: false, error: error.message };

  revalidatePath("/");
  revalidatePath("/today");
  revalidatePath("/payments");
  revalidatePath("/portal");
  revalidatePath("/reports");
  return { ok: true, data: data as Payment };
}

export async function rejectPaymentAction(paymentId: string, reason: string): Promise<ActionResult> {
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.rpc("reject_payment", {
    p_payment_id: paymentId,
    p_reason: reason || "Reference not verified",
  });

  if (error) return { ok: false, error: error.message };

  revalidatePath("/payments");
  revalidatePath("/portal");
  return { ok: true };
}

export async function updatePaymentAction(paymentId: string, input: unknown): Promise<ActionResult<Payment>> {
  const parsed = paymentSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid payment details" };
  }

  const supabase = await createServerSupabaseClient();
  const v = parsed.data;

  const { data, error } = await supabase.rpc("update_payment", {
    p_payment_id: paymentId,
    p_amount: v.amount,
    p_method: v.method,
    p_payment_date: v.payment_date,
    p_reference_number: v.reference_number || null,
    p_notes: v.notes || null,
    p_target_instalment_id: v.target_instalment_id || null,
  });

  if (error) return { ok: false, error: error.message };

  revalidatePath("/");
  revalidatePath("/today");
  revalidatePath("/payments");
  revalidatePath(`/members/${v.member_id}`);
  revalidatePath(`/payments/${paymentId}/receipt`);
  revalidatePath("/reports");
  return { ok: true, data: data as Payment };
}

export async function voidPaymentAction(paymentId: string, reason: string): Promise<ActionResult> {
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.rpc("void_payment", {
    p_payment_id: paymentId,
    p_reason: reason || "Undone by user",
  });

  if (error) return { ok: false, error: error.message };

  revalidatePath("/");
  revalidatePath("/today");
  revalidatePath("/payments");
  revalidatePath("/members");
  revalidatePath("/groups");
  revalidatePath("/reports");
  return { ok: true };
}
