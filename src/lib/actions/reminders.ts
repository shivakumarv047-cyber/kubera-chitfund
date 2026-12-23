"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { ReminderCategory, ReminderLanguage } from "@/types/database";
import type { ActionResult } from "./groups";

export async function logReminderAction(params: {
  groupId: string;
  memberId: string;
  instalmentId: string | null;
  category: ReminderCategory;
  language: ReminderLanguage;
  message: string;
  whatsappNumber: string;
}): Promise<ActionResult> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not authenticated" };

  const { error } = await supabase.from("reminders").insert({
    group_id: params.groupId,
    member_id: params.memberId,
    instalment_id: params.instalmentId,
    category: params.category,
    language: params.language,
    message: params.message,
    whatsapp_number: params.whatsappNumber,
    channel: "whatsapp",
    sent_by: user.id,
  });

  if (error) return { ok: false, error: error.message };

  revalidatePath("/today");
  revalidatePath("/reminders");
  revalidatePath(`/members/${params.memberId}`);
  return { ok: true };
}
