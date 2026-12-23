import { requireRole } from "@/lib/auth/session";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/layout/app-shell";
import type { QuickMemberOption } from "@/components/payments/quick-pay-dialog";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireRole(["owner", "staff"]);
  const supabase = await createServerSupabaseClient();

  const [membersRes, pendingRes] = await Promise.all([
    supabase
      .from("members")
      .select("id, name, slot_number, groups(code, name)")
      .eq("is_active", true)
      .order("name", { ascending: true })
      .limit(200),
    supabase
      .from("payments")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending_confirmation"),
  ]);

  const quickMembers: QuickMemberOption[] = (membersRes.data ?? []).map((m) => {
    const grp = Array.isArray(m.groups) ? m.groups[0] : m.groups;
    return {
      id: m.id,
      name: m.name,
      slot_number: m.slot_number,
      group_code: grp?.code ?? "",
      group_name: grp?.name ?? "",
    };
  });

  return (
    <AppShell
      profile={profile}
      quickMembers={quickMembers}
      pendingUpiCount={pendingRes.count ?? 0}
    >
      {children}
    </AppShell>
  );
}
