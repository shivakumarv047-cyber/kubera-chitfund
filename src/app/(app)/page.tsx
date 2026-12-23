import Link from "next/link";
import {
  IndianRupee,
  AlertTriangle,
  Users,
  Layers,
  CalendarCheck,
  ArrowRight,
  Clock,
  Trophy,
} from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getSessionProfile } from "@/lib/auth/session";
import {
  computePayoutAmount,
  formatINR,
  getCurrentGroupMonth,
  getTodayIso,
} from "@/lib/domain/chit";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CollectionPot } from "@/components/three/collection-pot";
import { ChitWheel } from "@/components/three/chit-wheel";
import { CollectionChart } from "@/components/dashboard/collection-chart";
import type { Group } from "@/types/database";

export default async function DashboardPage() {
  const session = await getSessionProfile();
  const supabase = await createServerSupabaseClient();
  const today = getTodayIso();
  const currentMonthStart = `${today.slice(0, 7)}-01`;
  const nextMonthDate = new Date(`${currentMonthStart}T00:00:00Z`);
  nextMonthDate.setUTCMonth(nextMonthDate.getUTCMonth() + 1);
  const nextMonthStart = nextMonthDate.toISOString().slice(0, 10);

  const [groupsRes, membersRes, instRes, pendingUpiRes, liftsRes] = await Promise.all([
    supabase.from("groups").select("*").order("created_at", { ascending: false }),
    supabase.from("members").select("id, name, group_id"),
    supabase
      .from("instalments")
      .select("group_id, month_number, due_date, due_amount, paid_amount, status"),
    supabase
      .from("payments")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending_confirmation"),
    supabase.from("lifts").select("group_id, month_number, member_id, payout_amount, payout_status"),
  ]);

  const groups = (groupsRes.data ?? []) as Group[];
  const members = membersRes.data ?? [];
  const insts = instRes.data ?? [];
  const lifts = liftsRes.data ?? [];
  const pendingUpiCount = pendingUpiRes.count ?? 0;

  const memberNameById = new Map<string, string>();
  members.forEach((m) => memberNameById.set(m.id, m.name));

  // Monthly pot (instalments due in current calendar month)
  const thisMonthInsts = insts.filter(
    (i) => i.due_date >= currentMonthStart && i.due_date < nextMonthStart
  );
  const monthCollected = thisMonthInsts.reduce((s, i) => s + Number(i.paid_amount), 0);
  const monthExpected = thisMonthInsts.reduce((s, i) => s + Number(i.due_amount), 0);

  const overdueInsts = insts.filter((i) => i.status !== "paid" && i.due_date < today);
  const overdueTotal = overdueInsts.reduce(
    (s, i) => s + Math.max(0, Number(i.due_amount) - Number(i.paid_amount)),
    0
  );

  const totalCollectedAll = insts.reduce((s, i) => s + Number(i.paid_amount), 0);

  // Featured group for Chit Wheel
  const primaryGroup = groups[0] ?? null;
  const wheelMonths = primaryGroup
    ? Array.from({ length: primaryGroup.duration_months }, (_, idx) => {
        const m = idx + 1;
        const curr = getCurrentGroupMonth(primaryGroup.start_date, primaryGroup.duration_months);
        const lift = lifts.find((l) => l.group_id === primaryGroup.id && l.month_number === m);
        const mInsts = insts.filter((i) => i.group_id === primaryGroup.id && i.month_number === m);
        return {
          month: m,
          status: lift ? ("lifted" as const) : m === curr ? ("current" as const) : ("upcoming" as const),
          payoutAmount: computePayoutAmount(m, Number(primaryGroup.base_payout), Number(primaryGroup.payout_increment)),
          liftedMemberName: lift ? memberNameById.get(lift.member_id) ?? null : null,
          collected: mInsts.reduce((s, i) => s + Number(i.paid_amount), 0),
          expected: mInsts.reduce((s, i) => s + Number(i.due_amount), 0),
        };
      })
    : [];

  // Recharts last/active 6 months bar data
  const byMonthMap = new Map<string, { collected: number; expected: number }>();
  for (const i of insts) {
    const key = i.due_date.slice(0, 7);
    const curr = byMonthMap.get(key) ?? { collected: 0, expected: 0 };
    curr.collected += Number(i.paid_amount);
    curr.expected += Number(i.due_amount);
    byMonthMap.set(key, curr);
  }
  const chartData = Array.from(byMonthMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(0, 8)
    .map(([key, v]) => ({
      label: key.slice(2),
      collected: v.collected,
      expected: v.expected,
    }));

  return (
    <div className="space-y-6">
      {/* Greeting Banner */}
      <div className="rounded-2xl bg-navy text-ivory p-5 sm:p-6 relative overflow-hidden">
        <div
          aria-hidden
          className="absolute -right-12 -top-12 h-48 w-48 rounded-full bg-gold/20 blur-2xl"
        />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-[11px] font-bold uppercase tracking-widest text-gold">
              Plan Today... Prosper Tomorrow...
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold">
              Vanakkam, {session?.profile.full_name || "Treasury Admin"}
            </h1>
            <p className="text-xs sm:text-sm text-[#CBD5EC]">
              {groups.length} active chit group(s) • {members.length} enrolled member(s)
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/today"
              className="inline-flex items-center gap-1.5 rounded-xl bg-gold text-navy-deep px-4 py-2 text-xs font-bold hover:opacity-90"
            >
              <CalendarCheck className="h-4 w-4" />
              Open Today List
            </Link>
            {pendingUpiCount > 0 && (
              <Link
                href="/payments"
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 border border-gold/40 text-ivory px-3.5 py-2 text-xs font-bold hover:bg-white/25"
              >
                <Clock className="h-4 w-4 text-gold" />
                {pendingUpiCount} UPI Pending
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
            <span>Total Collected</span>
            <IndianRupee className="h-4 w-4 text-emerald-brand" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold tabular-money text-emerald-brand dark:text-[#5CD3A4] mt-1.5">
            {formatINR(totalCollectedAll)}
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
            <span>Overdue Balance</span>
            <AlertTriangle className="h-4 w-4 text-coral" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold tabular-money text-coral mt-1.5">
            {formatINR(overdueTotal)}
          </div>
          <div className="text-[11px] text-muted-foreground mt-0.5">
            {overdueInsts.length} instalment(s)
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
            <span>Groups</span>
            <Layers className="h-4 w-4 text-gold" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold tabular-money mt-1.5">
            {groups.length}
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
            <span>Members / Lifts</span>
            <Users className="h-4 w-4 text-violet-brand" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold tabular-money mt-1.5">
            {members.length} <span className="text-sm font-bold text-gold">/ {lifts.length}</span>
          </div>
        </Card>
      </div>

      {/* 3D Collection Pot + Recharts Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-1">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Monthly Collection Pot</CardTitle>
            <CardDescription>Fills as this month&apos;s payments arrive</CardDescription>
          </CardHeader>
          <CardContent>
            <CollectionPot collected={monthCollected} expected={monthExpected} />
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">Collection vs Expected</CardTitle>
              <CardDescription>Monthly treasury progress across all groups</CardDescription>
            </div>
            <Link href="/reports" className="text-xs font-bold text-navy dark:text-gold inline-flex items-center gap-1">
              Reports <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent>
            <CollectionChart data={chartData} />
          </CardContent>
        </Card>
      </div>

      {/* Signature 3D Chit Wheel */}
      <Card>
        <CardHeader className="pb-2 flex flex-row items-center justify-between flex-wrap gap-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Trophy className="h-5 w-5 text-gold" />
              Chit Wheel {primaryGroup ? `— ${primaryGroup.name}` : ""}
            </CardTitle>
            <CardDescription>
              Tap a coin to inspect that month&apos;s lift status, payout, and collection.
            </CardDescription>
          </div>
          {primaryGroup ? (
            <Link href={`/groups/${primaryGroup.id}`}>
              <Badge variant="gold">{primaryGroup.code} →</Badge>
            </Link>
          ) : (
            <Link href="/groups">
              <Badge variant="gold">Create Group →</Badge>
            </Link>
          )}
        </CardHeader>
        <CardContent>
          {primaryGroup ? (
            <ChitWheel months={wheelMonths} />
          ) : (
            <div className="py-10 text-center space-y-2">
              <p className="text-sm text-muted-foreground">
                Create your first chit group to activate the interactive 20-coin Chit Wheel.
              </p>
              <Link
                href="/groups"
                className="inline-flex items-center gap-1.5 rounded-xl bg-gold text-navy-deep px-4 py-2 text-xs font-bold"
              >
                Create First Group
              </Link>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
