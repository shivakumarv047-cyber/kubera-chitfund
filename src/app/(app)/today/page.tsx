import { createServerSupabaseClient } from "@/lib/supabase/server";
import { deriveReminderCategory } from "@/lib/domain/chit";
import { TodayChecklist, type TodayItem } from "@/components/today/today-checklist";
import type { ReminderLanguage } from "@/types/database";

export default async function TodayPage() {
  const supabase = await createServerSupabaseClient();

  const { data } = await supabase
    .from("instalments")
    .select(
      "id, month_number, due_date, due_amount, paid_amount, status, group_id, member_id, members(name, phone, whatsapp, preferred_language, slot_number), groups(name, code)"
    )
    .neq("status", "paid")
    .order("due_date", { ascending: true })
    .limit(250);

  const items: TodayItem[] = [];
  for (const row of data ?? []) {
    const category = deriveReminderCategory(row.due_date);
    if (!category) continue;
    const m = Array.isArray(row.members) ? row.members[0] : row.members;
    const g = Array.isArray(row.groups) ? row.groups[0] : row.groups;
    const balance = Math.max(0, Number(row.due_amount) - Number(row.paid_amount));
    if (balance <= 0) continue;

    items.push({
      instalment_id: row.id,
      member_id: row.member_id,
      member_name: m?.name ?? "Member",
      phone: m?.phone ?? "",
      whatsapp: m?.whatsapp ?? m?.phone ?? "",
      preferred_language: (m?.preferred_language as ReminderLanguage) ?? "en",
      slot_number: m?.slot_number ?? 0,
      group_id: row.group_id,
      group_name: g?.name ?? "Group",
      group_code: g?.code ?? "",
      month_number: row.month_number,
      due_date: row.due_date,
      due_amount: Number(row.due_amount),
      paid_amount: Number(row.paid_amount),
      balance,
      category,
    });
  }

  return <TodayChecklist items={items} />;
}
