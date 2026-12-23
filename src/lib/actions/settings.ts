"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { staffInviteSchema, upiSettingsSchema } from "@/lib/validation/schemas";
import type { ActionResult } from "./groups";

export async function saveUpiSettingsAction(input: unknown): Promise<ActionResult> {
  const parsed = upiSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid UPI settings" };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not authenticated" };

  const { error } = await supabase
    .from("upi_settings")
    .update({
      ...parsed.data,
      upi_id: parsed.data.upi_id || null,
      instructions_en: parsed.data.instructions_en || null,
      instructions_ta: parsed.data.instructions_ta || null,
      updated_by: user.id,
    })
    .eq("singleton", true);

  if (error) return { ok: false, error: error.message };

  revalidatePath("/settings");
  revalidatePath("/portal/pay");
  return { ok: true };
}

export async function uploadUpiQrAction(formData: FormData): Promise<ActionResult<{ url: string }>> {
  const file = formData.get("file") as File | null;
  if (!file) return { ok: false, error: "Please choose an image file." };

  const allowedTypes = ["image/png", "image/jpeg", "image/webp"];
  if (!allowedTypes.includes(file.type)) {
    return { ok: false, error: "Upload a PNG, JPG, or WebP QR image." };
  }
  if (file.size > 5 * 1024 * 1024) {
    return { ok: false, error: "Image must be smaller than 5 MB." };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not authenticated" };

  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `kubera-upi-qr-${Date.now()}.${ext}`;

  const { error: uploadErr } = await supabase.storage.from("upi-qr").upload(path, file, {
    cacheControl: "3600",
    upsert: true,
    contentType: file.type,
  });

  if (uploadErr) return { ok: false, error: uploadErr.message };

  const { data: pub } = supabase.storage.from("upi-qr").getPublicUrl(path);

  const { error: dbErr } = await supabase
    .from("upi_settings")
    .update({
      qr_storage_path: path,
      qr_public_url: pub.publicUrl,
      updated_by: user.id,
    })
    .eq("singleton", true);

  if (dbErr) return { ok: false, error: dbErr.message };

  revalidatePath("/settings");
  revalidatePath("/portal/pay");
  return { ok: true, data: { url: pub.publicUrl } };
}

export async function createStaffUserAction(input: unknown): Promise<ActionResult> {
  const parsed = staffInviteSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid user details" };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not authenticated" };

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (profile?.role !== "owner") {
    return { ok: false, error: "Only the owner can create staff or owner accounts." };
  }

  try {
    const admin = createAdminClient();
    const { data: created, error } = await admin.auth.admin.createUser({
      email: parsed.data.email,
      password: parsed.data.password,
      email_confirm: true,
      user_metadata: { full_name: parsed.data.full_name },
    });

    if (error || !created.user) {
      return { ok: false, error: error?.message ?? "Could not create user." };
    }

    await admin.from("profiles").upsert({
      id: created.user.id,
      email: parsed.data.email,
      full_name: parsed.data.full_name,
      phone: parsed.data.phone || null,
      role: parsed.data.role,
      is_active: true,
    });

    revalidatePath("/settings");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Failed to create user." };
  }
}

export async function toggleUserActiveAction(profileId: string, isActive: boolean): Promise<ActionResult> {
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("profiles").update({ is_active: isActive }).eq("id", profileId);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/settings");
  return { ok: true };
}
