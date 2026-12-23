import Link from "next/link";
import { Users, Phone, Trophy } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getSessionProfile } from "@/lib/auth/session";
import { formatINR } from "@/lib/domain/chit";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EnrollMemberButton } from "@/components/members/enroll-member-button";
import type { Group } from "@/types/database";

export default async function MembersPage() {
  const session = await getSessionProfile();
  const isOwner = session?.profile.role === "owner";
  const supabase = await createServerSupabaseClient();

  const [groupsRes, membersRes, instRes, liftsRes] = await Promise.all([
    supabase.from("groups").select("id, name, code, max_members").order("created_at", { ascending: false }),
    supabase
      .from("members")
      .select("id, group_id, slot_number, name, phone, whatsapp, preferred_language, auth_user_id, groups(name, code)")
      .order("name", { ascending: true }),
    supabase.from("instalments").select("member_id, due_amount, paid_amount"),
    supabase.from("lifts").select("member_id, month_number"),
  ]);

  const groups = (groupsRes.data ?? []) as Pick<Group, "id" | "name" | "code" | "max_members">[];
  const members = membersRes.data ?? [];
  const liftMap = new Map<string, number>();
  (liftsRes.data ?? []).forEach((l) => liftMap.set(l.member_id, l.month_number));

  const totals = new Map<string, { paid: number; due: number }>();
  for (const i of instRes.data ?? []) {
    const curr = totals.get(i.member_id) ?? { paid: 0, due: 0 };
    curr.paid += Number(i.paid_amount);
    curr.due += Number(i.due_amount);
    totals.set(i.member_id, curr);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold">Members</h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            All enrolled members across groups, their slots, lift status, and passbooks.
          </p>
        </div>
        <EnrollMemberButton groups={groups} isOwner={isOwner} />
      </div>

      {members.length === 0 ? (
        <Card className="p-10 text-center space-y-3">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-secondary flex items-center justify-center">
            <Users className="h-6 w-6 text-emerald-brand" />
          </div>
          <h2 className="font-bold">No members enrolled yet</h2>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto">
            {groups.length === 0
              ? "First create a chit group, then enroll members."
              : "Add a member to automatically generate 20 monthly instalments."}
          </p>
        </Card>
      ) : (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Directory ({members.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs uppercase text-muted-foreground">
                    <th className="py-2.5 pr-3">Member</th>
                    <th className="py-2.5 px-3">Group / Slot</th>
                    <th className="py-2.5 px-3">Phone</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Paid</th>
                    <th className="py-2.5 px-3 text-right">Balance</th>
                    <th className="py-2.5 pl-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {members.map((m) => {
                    const grp = Array.isArray(m.groups) ? m.groups[0] : m.groups;
                    const tot = totals.get(m.id) ?? { paid: 0, due: 0 };
                    const liftMonth = liftMap.get(m.id);
                    return (
                      <tr key={m.id} className="hover:bg-secondary/40">
                        <td className="py-3 pr-3 font-semibold">{m.name}</td>
                        <td className="py-3 px-3 text-xs">
                          <span className="font-bold text-gold">{grp?.code}</span> • Slot #{m.slot_number}
                        </td>
                        <td className="py-3 px-3 text-muted-foreground tabular-money">{m.phone}</td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {liftMonth ? (
                              <Badge variant="gold">
                                <Trophy className="h-3 w-3" />
                                Lifted M{liftMonth}
                              </Badge>
                            ) : (
                              <Badge variant="secondary">Active</Badge>
                            )}
                            {m.auth_user_id && <Badge variant="violet">Portal</Badge>}
                          </div>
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
                            Passbook →
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="md:hidden space-y-2.5">
              {members.map((m) => {
                const grp = Array.isArray(m.groups) ? m.groups[0] : m.groups;
                const tot = totals.get(m.id) ?? { paid: 0, due: 0 };
                const liftMonth = liftMap.get(m.id);
                return (
                  <Link
                    key={m.id}
                    href={`/members/${m.id}`}
                    className="block rounded-xl border border-border bg-background p-3 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-sm truncate">{m.name}</div>
                        <div className="text-xs text-muted-foreground">
                          <span className="font-semibold text-gold">{grp?.code}</span> • Slot #{m.slot_number}
                        </div>
                        <div className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5 tabular-money">
                          <Phone className="h-3 w-3" />
                          {m.phone}
                        </div>
                      </div>
                      {liftMonth ? (
                        <Badge variant="gold">M{liftMonth}</Badge>
                      ) : (
                        <Badge variant="secondary">Active</Badge>
                      )}
                    </div>
                    <div className="flex justify-between text-xs pt-1.5 border-t border-border tabular-money">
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
          </CardContent>
        </Card>
      )}
    </div>
  );
}
