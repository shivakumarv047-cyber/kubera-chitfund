import Link from "next/link";
import { Trophy, QrCode, Receipt, BookOpen } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getSessionProfile } from "@/lib/auth/session";
import { formatDateIN, formatINR, PAYMENT_METHOD_LABELS } from "@/lib/domain/chit";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PaymentStatusBadge, PayoutStatusBadge } from "@/components/ui/status-badge";
import { MemberPassbook } from "@/components/members/member-passbook";
import type { Instalment, Lift, Payment } from "@/types/database";

export default async function MemberPortalPage() {
  const session = await getSessionProfile();
  const supabase = await createServerSupabaseClient();

  // RLS strictly restricts this query to the logged-in member's own slot(s)!
  const { data: myMembers } = await supabase
    .from("members")
    .select("*, groups(name, code, chit_amount, due_day, duration_months)")
    .eq("auth_user_id", session?.userId ?? "")
    .order("created_at", { ascending: true });

  if (!myMembers || myMembers.length === 0) {
    return (
      <Card className="p-8 text-center space-y-2">
        <BookOpen className="h-8 w-8 text-gold mx-auto" />
        <h2 className="font-bold text-base">No chit slot linked yet</h2>
        <p className="text-xs text-muted-foreground max-w-sm mx-auto">
          Please ask the Kubera Chit Funds owner to link your email address to your member slot.
        </p>
      </Card>
    );
  }

  const memberIds = myMembers.map((m) => m.id);
  const [instRes, payRes, liftRes] = await Promise.all([
    supabase
      .from("instalments")
      .select("*")
      .in("member_id", memberIds)
      .order("month_number", { ascending: true }),
    supabase
      .from("payments")
      .select("*")
      .in("member_id", memberIds)
      .order("payment_date", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase.from("lifts").select("*").in("member_id", memberIds),
  ]);

  const allInsts = (instRes.data ?? []) as Instalment[];
  const allPays = (payRes.data ?? []) as Payment[];
  const allLifts = (liftRes.data ?? []) as Lift[];

  return (
    <div className="space-y-8">
      {myMembers.map((m) => {
        const grp = Array.isArray(m.groups) ? m.groups[0] : m.groups;
        const insts = allInsts.filter((i) => i.member_id === m.id);
        const pays = allPays.filter((p) => p.member_id === m.id);
        const lift = allLifts.find((l) => l.member_id === m.id);

        const totalDue = insts.reduce((s, i) => s + Number(i.due_amount), 0);
        const totalPaid = insts.reduce((s, i) => s + Number(i.paid_amount), 0);

        return (
          <div key={m.id} className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="font-display text-xl font-bold">{grp?.name}</h2>
                  <Badge variant="gold">Slot #{m.slot_number}</Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {grp?.code} • Chit {formatINR(grp?.chit_amount)} • Due on day {grp?.due_day}
                </p>
              </div>
              <Link
                href="/portal/pay"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gold text-navy-deep px-4 py-2 text-xs font-bold hover:opacity-90"
              >
                <QrCode className="h-4 w-4" />
                Pay via UPI
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <Card className="p-4">
                <div className="text-[11px] font-semibold uppercase text-muted-foreground">Paid</div>
                <div className="text-lg sm:text-xl font-extrabold tabular-money text-emerald-brand dark:text-[#5CD3A4] mt-1">
                  {formatINR(totalPaid)}
                </div>
              </Card>
              <Card className="p-4">
                <div className="text-[11px] font-semibold uppercase text-muted-foreground">Balance</div>
                <div className="text-lg sm:text-xl font-extrabold tabular-money text-coral mt-1">
                  {formatINR(Math.max(0, totalDue - totalPaid))}
                </div>
              </Card>
              <Card className="p-4 col-span-2 sm:col-span-1">
                <div className="text-[11px] font-semibold uppercase text-muted-foreground">Lift Status</div>
                {lift ? (
                  <div className="mt-1 space-y-1">
                    <div className="text-sm font-bold flex items-center gap-1 text-gold">
                      <Trophy className="h-4 w-4" />
                      Month {lift.month_number} • {formatINR(lift.payout_amount)}
                    </div>
                    <PayoutStatusBadge status={lift.payout_status} />
                  </div>
                ) : (
                  <div className="text-sm font-semibold text-muted-foreground mt-1">Not lifted yet</div>
                )}
              </Card>
            </div>

            <Card className="p-4 sm:p-5">
              <MemberPassbook instalments={insts} liftMonth={lift?.month_number ?? null} />
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <Receipt className="h-4 w-4 text-gold" />
                  My Receipts &amp; Submissions ({pays.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {pays.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-6 text-center">No payments yet.</p>
                ) : (
                  <div className="space-y-2">
                    {pays.map((p) => (
                      <div
                        key={p.id}
                        className="rounded-xl border border-border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-xs font-bold">{p.receipt_number}</span>
                            <PaymentStatusBadge status={p.status} />
                            <Badge variant="outline">{PAYMENT_METHOD_LABELS[p.method] ?? p.method}</Badge>
                          </div>
                          <div className="text-xs text-muted-foreground mt-0.5">
                            {formatDateIN(p.payment_date)}
                            {p.reference_number ? ` • Ref: ${p.reference_number}` : ""}
                          </div>
                        </div>
                        <div className="text-base font-extrabold tabular-money">
                          {formatINR(p.amount)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        );
      })}
    </div>
  );
}
