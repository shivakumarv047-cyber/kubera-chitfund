"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { memberSchema } from "@/lib/validation/schemas";
import type { ActionResult } from "./groups";

export async function createMemberAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = memberSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid member details" };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not authenticated" };

  const v = parsed.data;
  let authUserId: string | null = null;

  // Optional member portal login creation (requires owner/staff & SUPABASE_SERVICE_ROLE_KEY)
  if (v.create_portal_login) {
    if (!v.email) {
      return { ok: false, error: "Member email is required to create a portal login." };
    }
    if (!v.portal_password || v.portal_password.length < 8) {
      return { ok: false, error: "Portal password must be at least 8 characters." };
    }

    try {
      const admin = createAdminClient();
      const { data: createdUser, error: authErr } = await admin.auth.admin.createUser({
        email: v.email,
        password: v.portal_password,
        email_confirm: true,
        user_metadata: { full_name: v.name },
      });

      if (authErr || !createdUser.user) {
        return { ok: false, error: authErr?.message ?? "Failed to create member login account." };
      }

      authUserId = createdUser.user.id;
      await admin
        .from("profiles")
        .upsert({
          id: authUserId,
          email: v.email,
          full_name: v.name,
          phone: v.phone,
          role: "member",
          preferred_language: v.preferred_language,
        });
    } catch (e) {
      return {
        ok: false,
        error: e instanceof Error ? e.message : "Could not create portal login. Check SUPABASE_SERVICE_ROLE_KEY.",
      };
    }
  }

  const { data, error } = await supabase
    .from("members")
    .insert({
      group_id: v.group_id,
      auth_user_id: authUserId,
      slot_number: v.slot_number,
      name: v.name,
      phone: v.phone,
      whatsapp: v.whatsapp || v.phone,
      email: v.email || null,
      address: v.address || null,
      nominee_name: v.nominee_name || null,
      nominee_relation: v.nominee_relation || null,
      nominee_phone: v.nominee_phone || null,
      guarantor_name: v.guarantor_name || null,
      guarantor_phone: v.guarantor_phone || null,
      guarantor_address: v.guarantor_address || null,
      preferred_language: v.preferred_language,
      notes: v.notes || null,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (error) {
    if (error.code === "23505") {
      return { ok: false, error: `Slot #${v.slot_number} is already taken in this group.` };
    }
    return { ok: false, error: error.message };
  }

  revalidatePath("/");
  revalidatePath("/groups");
  revalidatePath(`/groups/${v.group_id}`);
  revalidatePath("/members");
  revalidatePath("/today");
  return { ok: true, data: { id: data.id } };
}

export async function updateMemberAction(memberId: string, input: unknown): Promise<ActionResult> {
  const parsed = memberSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid member details" };
  }

  const supabase = await createServerSupabaseClient();
  const v = parsed.data;

  const { error } = await supabase
    .from("members")
    .update({
      slot_number: v.slot_number,
      name: v.name,
      phone: v.phone,
      whatsapp: v.whatsapp || v.phone,
      email: v.email || null,
      address: v.address || null,
      nominee_name: v.nominee_name || null,
      nominee_relation: v.nominee_relation || null,
      nominee_phone: v.nominee_phone || null,
      guarantor_name: v.guarantor_name || null,
      guarantor_phone: v.guarantor_phone || null,
      guarantor_address: v.guarantor_address || null,
      preferred_language: v.preferred_language,
      notes: v.notes || null,
    })
    .eq("id", memberId);

  if (error) {
    if (error.code === "23505") {
      return { ok: false, error: `Slot #${v.slot_number} is already taken in this group.` };
    }
    return { ok: false, error: error.message };
  }

  revalidatePath(`/members/${memberId}`);
  revalidatePath(`/groups/${v.group_id}`);
  revalidatePath("/members");
  revalidatePath("/today");
  return { ok: true };
}

export async function createMemberPortalLoginAction(params: {
  memberId: string;
  email: string;
  password: string;
  name: string;
  phone: string;
  language: "en" | "ta";
}): Promise<ActionResult> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not authenticated" };

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (profile?.role !== "owner") {
    return { ok: false, error: "Only the owner can create member portal accounts." };
  }

  if (!params.email || !params.password || params.password.length < 8) {
    return { ok: false, error: "Provide a valid email and password (min 8 characters)." };
  }

  try {
    const admin = createAdminClient();
    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email: params.email.trim(),
      password: params.password,
      email_confirm: true,
      user_metadata: { full_name: params.name },
    });

    if (createErr || !created.user) {
      return { ok: false, error: createErr?.message ?? "Failed to create login." };
    }

    await admin.from("profiles").upsert({
      id: created.user.id,
      email: params.email.trim(),
      full_name: params.name,
      phone: params.phone,
      role: "member",
      preferred_language: params.language,
    });

    const { error: linkErr } = await supabase
      .from("members")
      .update({ auth_user_id: created.user.id, email: params.email.trim() })
      .eq("id", params.memberId);

    if (linkErr) return { ok: false, error: linkErr.message };

    revalidatePath(`/members/${params.memberId}`);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed to create portal login." };
  }
}

export async function deleteMemberAction(memberId: string, groupId: string): Promise<ActionResult> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not authenticated" };

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (profile?.role !== "owner") {
    return { ok: false, error: "Only the owner can delete members." };
  }

  const { error } = await supabase.from("members").delete().eq("id", memberId);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/");
  revalidatePath("/members");
  revalidatePath(`/groups/${groupId}`);
  return { ok: true };
}

export async function globalSearchAction(query: string) {
  const q = query.trim();
  if (q.length < 2) return { groups: [], members: [], payments: [] };

  const supabase = await createServerSupabaseClient();
  const pattern = `%${q}%`;

  const [groupsRes, membersRes, paymentsRes] = await Promise.all([
    supabase
      .from("groups")
      .select("id, code, name, status")
      .or(`name.ilike.${pattern},code.ilike.${pattern}`)
      .limit(5),
    supabase
      .from("members")
      .select("id, name, phone, slot_number, group_id, groups(name, code)")
      .or(`name.ilike.${pattern},phone.ilike.${pattern},whatsapp.ilike.${pattern}`)
      .limit(8),
    supabase
      .from("payments")
      .select("id, receipt_number, amount, method, payment_date, status, member_id, members(name)")
      .or(`receipt_number.ilike.${pattern},reference_number.ilike.${pattern}`)
      .limit(5),
  ]);

  return {
    groups: groupsRes.data ?? [],
    members: membersRes.data ?? [],
    payments: paymentsRes.data ?? [],
  };
}
