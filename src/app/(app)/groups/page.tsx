import Link from "next/link";
import { Layers, Users, Calendar, Trophy, ArrowRight } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { formatDateIN, formatINR, getCurrentGroupMonth } from "@/lib/domain/chit";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { NewGroupButton } from "@/components/groups/group-actions";
import type { Group } from "@/types/database";

export default async function GroupsPage() {
  const supabase = await createServerSupabaseClient();

  const [groupsRes, membersRes, liftsRes] = await Promise.all([
    supabase.from("groups").select("*").order("created_at", { ascending: false }),
    supabase.from("members").select("id, group_id"),
    supabase.from("lifts").select("id, group_id"),
  ]);

  const groups = (groupsRes.data ?? []) as Group[];
  const memberCounts = new Map<string, number>();
  const liftCounts = new Map<string, number>();

  for (const m of membersRes.data ?? []) {
    memberCounts.set(m.group_id, (memberCounts.get(m.group_id) ?? 0) + 1);
  }
  for (const l of liftsRes.data ?? []) {
    liftCounts.set(l.group_id, (liftCounts.get(l.group_id) ?? 0) + 1);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">Chit Groups</h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Manage ₹1,00,000 / 20-month chit series with automated short-month due dates.
          </p>
        </div>
        <NewGroupButton />
      </div>

      {groups.length === 0 ? (
        <Card className="p-10 text-center space-y-3">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-secondary flex items-center justify-center">
            <Layers className="h-6 w-6 text-gold" />
          </div>
          <h2 className="font-bold text-base">No chit groups yet</h2>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto">
            Create your first ₹1,00,000 / 20-month group to start enrolling members and tracking collections.
          </p>
          <div className="pt-2">
            <NewGroupButton />
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {groups.map((group) => {
            const count = memberCounts.get(group.id) ?? 0;
            const lifts = liftCounts.get(group.id) ?? 0;
            const currentMonth = getCurrentGroupMonth(group.start_date, group.duration_months);
            const pct = Math.round((count / Math.max(1, group.max_members)) * 100);

            return (
              <Link key={group.id} href={`/groups/${group.id}`} className="group block">
                <Card className="h-full transition-all hover:border-gold/70 hover:shadow-md">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-gold">
                          {group.code}
                        </div>
                        <CardTitle className="truncate mt-0.5">{group.name}</CardTitle>
                      </div>
                      <Badge
                        variant={
                          group.status === "active"
                            ? "emerald"
                            : group.status === "completed"
                              ? "gold"
                              : "secondary"
                        }
                      >
                        {group.status}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-baseline justify-between gap-2 border-b border-border pb-3">
                      <div>
                        <div className="text-[11px] text-muted-foreground">Chit Value</div>
                        <div className="text-xl font-extrabold tabular-money">
                          {formatINR(group.chit_amount)}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[11px] text-muted-foreground">Current Month</div>
                        <div className="text-sm font-bold tabular-money text-navy dark:text-gold">
                          M{currentMonth} / {group.duration_months}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div className="rounded-xl bg-secondary/60 p-2">
                        <div className="flex items-center gap-1 text-muted-foreground text-[10px]">
                          <Users className="h-3 w-3" />
                          Slots
                        </div>
                        <div className="font-bold tabular-money mt-0.5">
                          {count}/{group.max_members}
                        </div>
                      </div>
                      <div className="rounded-xl bg-secondary/60 p-2">
                        <div className="flex items-center gap-1 text-muted-foreground text-[10px]">
                          <Trophy className="h-3 w-3" />
                          Lifts
                        </div>
                        <div className="font-bold tabular-money mt-0.5">
                          {lifts}/{group.duration_months}
                        </div>
                      </div>
                      <div className="rounded-xl bg-secondary/60 p-2">
                        <div className="flex items-center gap-1 text-muted-foreground text-[10px]">
                          <Calendar className="h-3 w-3" />
                          Due Day
                        </div>
                        <div className="font-bold tabular-money mt-0.5">{group.due_day}</div>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] text-muted-foreground">
                        <span>Started {formatDateIN(group.start_date)}</span>
                        <span className="font-semibold text-foreground">{pct}% filled</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-secondary overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-brand transition-all"
                          style={{ width: `${Math.min(100, pct)}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-end text-xs font-semibold text-navy dark:text-gold group-hover:translate-x-0.5 transition-transform">
                      Open Group <ArrowRight className="h-3.5 w-3.5 ml-1" />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
