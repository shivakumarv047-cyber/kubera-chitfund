import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getSessionProfile } from "@/lib/auth/session";
import { PaymentsManager, type PaymentRow } from "@/components/payments/payments-manager";
import type { QuickMemberOption } from "@/components/payments/quick-pay-dialog";

export default async function PaymentsPage() {
  const session = await getSessionProfile();
  const isOwner = session?.profile.role === "owner";
  const supabase = await createServerSupabaseClient();

  const [payRes, memRes] = await Promise.all([
    supabase
      .from("payments")
      .select("*, members(name, slot_number), groups(code, name)")
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("members")
      .select("id, name, slot_number, groups(code, name)")
      .eq("is_active", true)
      .order("name", { ascending: true }),
  ]);

  const payments: PaymentRow[] = (payRes.data ?? []).map((p) => {
    const m = Array.isArray(p.members) ? p.members[0] : p.members;
    const g = Array.isArray(p.groups) ? p.groups[0] : p.groups;
    return {
      ...(p as unknown as PaymentRow),
      member_name: m?.name ?? "Member",
      slot_number: m?.slot_number ?? 0,
      group_code: g?.code ?? "",
      group_name: g?.name ?? "",
    };
  });

  const members: QuickMemberOption[] = (memRes.data ?? []).map((m) => {
    const g = Array.isArray(m.groups) ? m.groups[0] : m.groups;
    return {
      id: m.id,
      name: m.name,
      slot_number: m.slot_number,
      group_code: g?.code ?? "",
      group_name: g?.name ?? "",
    };
  });

  return <PaymentsManager payments={payments} members={members} isOwner={isOwner} />;
}
