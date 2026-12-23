import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getSessionProfile } from "@/lib/auth/session";
import { MemberUpiPayForm } from "@/components/portal/member-upi-pay-form";
import type { UpiSettings } from "@/types/database";

export default async function MemberPayPage() {
  const session = await getSessionProfile();
  const supabase = await createServerSupabaseClient();

  const [membersRes, upiRes] = await Promise.all([
    supabase
      .from("members")
      .select("id, slot_number, groups(name, code, base_instalment)")
      .eq("auth_user_id", session?.userId ?? ""),
    supabase.from("upi_settings").select("*").eq("singleton", true).maybeSingle(),
  ]);

  const members = (membersRes.data ?? []).map((m) => {
    const g = Array.isArray(m.groups) ? m.groups[0] : m.groups;
    return {
      id: m.id,
      label: `${g?.name ?? "Group"} (${g?.code ?? ""}) — Slot #${m.slot_number}`,
      suggestedAmount: Number(g?.base_instalment ?? 5000),
    };
  });

  return <MemberUpiPayForm members={members} upi={(upiRes.data as UpiSettings | null) ?? null} />;
}
