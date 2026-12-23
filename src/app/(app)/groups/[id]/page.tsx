import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Phone, Trophy, Users, Calendar } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getSessionProfile } from "@/lib/auth/session";
import {
  computePayoutAmount,
  formatDateIN,
  formatINR,
  getCurrentGroupMonth,
} from "@/lib/domain/chit";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EditGroupButton } from "@/components/groups/group-actions";
import { DeleteGroupButton } from "@/components/groups/delete-group-button";
import { EnrollMemberButton } from "@/components/members/enroll-member-button";
import { ChitWheel } from "@/components/three/chit-wheel";
import type { Group, Lift, Member } from "@/types/database";

export default async function GroupDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getSessionProfile();
  const isOwner = session?.profile.role === "owner";
  const supabase = await createServerSupabaseClient();

  const [groupRes, membersRes, liftsRes, instalmentsRes] = await Promise.all([
    supabase.from("groups").select("*").eq("id", id).single(),
    supabase.from("members").select("*").eq("group_id", id).order("slot_number", { ascending: true }),
    supabase.from("lifts").select("*").eq("group_id", id).order("month_number", { ascending: true }),
    supabase.from("instalments").select("member_id, due_amount, paid_amount, status, month_number").eq("group_id", id),
  ]);

  if (!groupRes.data) notFound();
  const group = groupRes.data as Group;
  const members = (membersRes.data ?? []) as Member[];
  const lifts = (liftsRes.data ?? []) as Lift[];
  const insts = instalmentsRes.data ?? [];

  const liftByMember = new Map<string, Lift>();
  const liftByMonth = new Map<number, Lift>();
  const memberById = new Map<string, Member>();
  members.forEach((m) => memberById.set(m.id, m));
  lifts.forEach((l) => {
    liftByMember.set(l.member_id, l);
    liftByMonth.set(l.month_number, l);
  });

  const currentMonth = getCurrentGroupMonth(group.start_date, group.duration_months);

  const memberTotals = new Map<string, { paid: number; due: number; overdueCount: number }>();
  const today = new Date().toISOString().slice(0, 10);
  void today;
  for (const i of insts) {
    const curr = memberTotals.get(i.member_id) ?? { paid: 0, due: 0, overdueCount: 0 };
    curr.paid += Number(i.paid_amount);
    curr.due += Number(i.due_amount);
    memberTotals.set(i.member_id, curr);
  }

  const totalCollected = insts.reduce((s, i) => s + Number(i.paid_amount), 0);
  const totalExpected = insts.reduce((s, i) => s + Number(i.due_amount), 0);

  const wheelMonths = Array.from({ length: group.duration_months }, (_, idx) => {
    const m = idx + 1;
    const l = liftByMonth.get(m);
    const liftedMember = l ? memberById.get(l.member_id) : undefined;
    const monthInsts = insts.filter((i) => i.month_number === m);
    const monthPaid = monthInsts.reduce((s, i) => s + Number(i.paid_amount), 0);
    const monthDue = monthInsts.reduce((s, i) => s + Number(i.due_amount), 0);
    return {
      month: m,
      status: l ? ("lifted" as const) : m === currentMonth ? ("current" as const) : ("upcoming" as const),
      payoutAmount: computePayoutAmount(m, Number(group.base_payout), Number(group.payout_increment)),
      liftedMemberName: liftedMember?.name ?? null,
      collected: monthPaid,
      expected: monthDue,
    };
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-1">
          <Link
            href="/groups"
            className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Groups
          </Link>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="font-display text-2xl sm:text-3xl font-bold">{group.name}</h1>
            <Badge variant="gold">{group.code}</Badge>
            <Badge variant={group.status === "active" ? "emerald" : "secondary"}>{group.status}</Badge>
          </div>
          <p className="text-xs text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 tabular-money">
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" />
              Start: {formatDateIN(group.start_date)} • Due day {group.due_day}
            </span>
            <span className="inline-flex items-center gap-1">
              <Users className="h-3.5 w-3.5" />
              {members.length}/{group.max_members} Members
            </span>
            <span className="inline-flex items-center gap-1">
              <Trophy className="h-3.5 w-3.5 text-gold" />
              {lifts.length}/{group.duration_months} Lifts
            </span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <EnrollMemberButton
            groups={[group]}
            defaultGroupId={group.id}
            takenSlots={members.map((m) => m.slot_number)}
            isOwner={isOwner}
          />
          <EditGroupButton group={group} />
          {isOwner && <DeleteGroupButton groupId={group.id} groupName={group.name} />}
        </div>
      </div>

      {/* Summary KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-4">
          <div className="text-[11px] font-semibold uppercase text-muted-foreground">Chit Value</div>
          <div className="text-xl font-extrabold tabular-money mt-1">{formatINR(group.chit_amount)}</div>
        </Card>
        <Card className="p-4">
          <div className="text-[11px] font-semibold uppercase text-muted-foreground">Total Collected</div>
          <div className="text-xl font-extrabold tabular-money mt-1 text-emerald-brand dark:text-[#5CD3A4]">
            {formatINR(totalCollected)}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-[11px] font-semibold uppercase text-muted-foreground">Total Pending</div>
          <div className="text-xl font-extrabold tabular-money mt-1 text-coral">
            {formatINR(Math.max(0, totalExpected - totalCollected))}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-[11px] font-semibold uppercase text-muted-foreground">This Month Payout</div>
          <div className="text-xl font-extrabold tabular-money mt-1 text-navy dark:text-gold">
            {formatINR(computePayoutAmount(currentMonth, Number(group.base_payout), Number(group.payout_increment)))}
          </div>
        </Card>
      </div>

      {/* Interactive 3D / 2D Chit Wheel */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle>Chit Wheel — {group.duration_months} Months</CardTitle>
        </CardHeader>
        <CardContent>
          <ChitWheel months={wheelMonths} />
        </CardContent>
      </Card>

      {/* Members List (table on desktop, cards on phone) */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
          <CardTitle>Members ({members.length} / {group.max_members})</CardTitle>
          <EnrollMemberButton
            groups={[group]}
            defaultGroupId={group.id}
            takenSlots={members.map((m) => m.slot_number)}
            isOwner={isOwner}
            label="Enroll"
          />
        </CardHeader>
        <CardContent>
          {members.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              No members enrolled yet. Click &ldquo;Add Member&rdquo; to auto-create 20 instalments.
            </p>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs uppercase text-muted-foreground">
                      <th className="py-2.5 pr-3">Slot</th>
                      <th className="py-2.5 px-3">Member</th>
                      <th className="py-2.5 px-3">Phone</th>
                      <th className="py-2.5 px-3">Lift</th>
                      <th className="py-2.5 px-3 text-right">Paid</th>
                      <th className="py-2.5 px-3 text-right">Balance</th>
                      <th className="py-2.5 pl-3 text-right">Passbook</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {members.map((m) => {
                      const tot = memberTotals.get(m.id) ?? { paid: 0, due: 0 };
                      const lift = liftByMember.get(m.id);
                      return (
                        <tr key={m.id} className="hover:bg-secondary/40 transition-colors">
                          <td className="py-3 pr-3 font-bold tabular-money text-gold">#{m.slot_number}</td>
                          <td className="py-3 px-3 font-semibold">{m.name}</td>
                          <td className="py-3 px-3 text-muted-foreground tabular-money">{m.phone}</td>
                          <td className="py-3 px-3">
                            {lift ? (
                              <Badge variant="gold">
                                <Trophy className="h-3 w-3" />
                                M{lift.month_number}
                              </Badge>
                            ) : (
                              <span className="text-xs text-muted-foreground">Not lifted</span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-right font-semibold tabular-money text-emerald-brand dark:text-[#5CD3A4]">
                            {formatINR(tot.paid)}
                          </td>
                          <td className="py-3 px-3 text-right font-semibold tabular-money">
                            {formatINR(Math.max(0, tot.due - tot.paid))}
                          </td>
                          <td className="py-3 pl-3 text-right">
                            <Link
                              href={`/members/${m.id}`}
                              className="text-xs font-bold text-navy dark:text-gold hover:underline"
                            >
                              Open →
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
              <div className="md:hidden space-y-2.5">
                {members.map((m) => {
                  const tot = memberTotals.get(m.id) ?? { paid: 0, due: 0 };
                  const lift = liftByMember.get(m.id);
                  return (
                    <Link
                      key={m.id}
                      href={`/members/${m.id}`}
                      className="block rounded-xl border border-border bg-background p-3 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-bold text-sm truncate">
                            <span className="text-gold mr-1.5">#{m.slot_number}</span>
                            {m.name}
                          </div>
                          <div className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                            <Phone className="h-3 w-3" />
                            {m.phone}
                          </div>
                        </div>
                        {lift && (
                          <Badge variant="gold">
                            <Trophy className="h-3 w-3" />
                            M{lift.month_number}
                          </Badge>
                        )}
                      </div>
                      <div className="flex justify-between text-xs pt-1 border-t border-border tabular-money">
                        <span className="text-emerald-brand dark:text-[#5CD3A4] font-semibold">
                          Paid: {formatINR(tot.paid)}
                        </span>
                        <span className="font-semibold">
                          Bal: {formatINR(Math.max(0, tot.due - tot.paid))}
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
