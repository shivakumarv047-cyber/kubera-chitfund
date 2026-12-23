"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { groupSchema } from "@/lib/validation/schemas";

export interface ActionResult<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
}

export async function createGroupAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = groupSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid group details" };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not authenticated" };

  const { data, error } = await supabase
    .from("groups")
    .insert({
      ...parsed.data,
      notes: parsed.data.notes || null,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (error) {
    if (error.code === "23505") {
      return { ok: false, error: `Group code "${parsed.data.code}" already exists.` };
    }
    return { ok: false, error: error.message };
  }

  revalidatePath("/");
  revalidatePath("/groups");
  return { ok: true, data: { id: data.id } };
}

export async function updateGroupAction(groupId: string, input: unknown): Promise<ActionResult> {
  const parsed = groupSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid group details" };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from("groups")
    .update({
      ...parsed.data,
      notes: parsed.data.notes || null,
    })
    .eq("id", groupId);

  if (error) return { ok: false, error: error.message };

  revalidatePath("/");
  revalidatePath("/groups");
  revalidatePath(`/groups/${groupId}`);
  return { ok: true };
}

export async function deleteGroupAction(groupId: string): Promise<ActionResult> {
  const supabase = await createServerSupabaseClient();
  const { data: userRes } = await supabase.auth.getUser();
  if (!userRes.user) return { ok: false, error: "Not authenticated" };

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", userRes.user.id)
    .single();

  if (profile?.role !== "owner") {
    return { ok: false, error: "Only the owner can delete groups." };
  }

  const { error } = await supabase.from("groups").delete().eq("id", groupId);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/");
  revalidatePath("/groups");
  return { ok: true };
}
