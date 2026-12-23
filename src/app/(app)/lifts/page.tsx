import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getSessionProfile } from "@/lib/auth/session";
import { LiftsManager, type FlaggedInstalment, type LiftRow } from "@/components/lifts/lifts-manager";
import type { Group, Member } from "@/types/database";

export default async function LiftsPage() {
  const session = await getSessionProfile();
  const isOwner = session?.profile.role === "owner";
  const supabase = await createServerSupabaseClient();

  const [groupsRes, membersRes, liftsRes, flaggedRes] = await Promise.all([
    supabase.from("groups").select("*").order("created_at", { ascending: false }),
    supabase.from("members").select("*").eq("is_active", true).order("slot_number", { ascending: true }),
    supabase
      .from("lifts")
      .select("*, groups(name, code), members(name, slot_number)")
      .order("lift_date", { ascending: false }),
    supabase
      .from("instalments")
      .select("id, month_number, due_amount, paid_amount, post_lift_difference, members(name), groups(code)")
      .eq("post_lift_review_needed", true)
      .order("month_number", { ascending: true }),
  ]);

  const lifts: LiftRow[] = (liftsRes.data ?? []).map((l) => {
    const g = Array.isArray(l.groups) ? l.groups[0] : l.groups;
    const m = Array.isArray(l.members) ? l.members[0] : l.members;
    return {
      ...(l as unknown as LiftRow),
      group_name: g?.name ?? "",
      group_code: g?.code ?? "",
      member_name: m?.name ?? "",
      slot_number: m?.slot_number ?? 0,
    };
  });

  const flaggedInstalments: FlaggedInstalment[] = (flaggedRes.data ?? []).map((f) => {
    const m = Array.isArray(f.members) ? f.members[0] : f.members;
    const g = Array.isArray(f.groups) ? f.groups[0] : f.groups;
    return {
      id: f.id,
      month_number: f.month_number,
      due_amount: Number(f.due_amount),
      paid_amount: Number(f.paid_amount),
      post_lift_difference: Number(f.post_lift_difference),
      member_name: m?.name ?? "Member",
      group_code: g?.code ?? "",
    };
  });

  return (
    <LiftsManager
      groups={(groupsRes.data ?? []) as Group[]}
      members={(membersRes.data ?? []) as Member[]}
      lifts={lifts}
      flaggedInstalments={flaggedInstalments}
      isOwner={isOwner}
    />
  );
}
