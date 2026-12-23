import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Phone, Mail, MapPin, Shield, Trophy, Receipt } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getSessionProfile } from "@/lib/auth/session";
import { formatDateIN, formatINR, PAYMENT_METHOD_LABELS } from "@/lib/domain/chit";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PaymentStatusBadge, PayoutStatusBadge } from "@/components/ui/status-badge";
import { MemberDetailClient } from "@/components/members/member-detail-actions";
import type { Group, Instalment, Lift, Member, Payment } from "@/types/database";

export default async function MemberDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getSessionProfile();
  const isOwner = session?.profile.role === "owner";
  const supabase = await createServerSupabaseClient();

  const [memberRes, instRes, payRes, liftRes] = await Promise.all([
    supabase.from("members").select("*").eq("id", id).single(),
    supabase.from("instalments").select("*").eq("member_id", id).order("month_number", { ascending: true }),
    supabase.from("payments").select("*").eq("member_id", id).order("payment_date", { ascending: false }).order("created_at", { ascending: false }),
    supabase.from("lifts").select("*").eq("member_id", id).maybeSingle(),
  ]);

  if (!memberRes.data) notFound();
  const member = memberRes.data as Member;

  const { data: groupData } = await supabase
    .from("groups")
    .select("*")
    .eq("id", member.group_id)
    .single();

  if (!groupData) notFound();
  const group = groupData as Group;
  const instalments = (instRes.data ?? []) as Instalment[];
  const payments = (payRes.data ?? []) as Payment[];
  const lift = (liftRes.data as Lift | null) ?? null;

  const totalDue = instalments.reduce((s, i) => s + Number(i.due_amount), 0);
  const totalPaid = instalments.reduce((s, i) => s + Number(i.paid_amount), 0);
  const unallocatedCredit = payments
    .filter((p) => p.status === "confirmed")
    .reduce((s, p) => s + Number(p.unallocated_amount), 0);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Link
          href={`/groups/${group.id}`}
          className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to {group.name}
        </Link>
        <div className="flex items-center gap-2 flex-wrap">
          <h1 className="font-display text-2xl sm:text-3xl font-bold">{member.name}</h1>
          <Badge variant="gold">Slot #{member.slot_number}</Badge>
          <Badge variant="outline">{group.code}</Badge>
          {member.auth_user_id && <Badge variant="violet">Portal Active</Badge>}
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1 tabular-money">
            <Phone className="h-3.5 w-3.5" />
            {member.phone}
          </span>
          {member.email && (
            <span className="inline-flex items-center gap-1">
              <Mail className="h-3.5 w-3.5" />
              {member.email}
            </span>
          )}
          {member.address && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" />
              {member.address}
            </span>
          )}
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-4">
          <div className="text-[11px] font-semibold uppercase text-muted-foreground">Total Due</div>
          <div className="text-xl font-extrabold tabular-money mt-1">{formatINR(totalDue)}</div>
        </Card>
        <Card className="p-4">
          <div className="text-[11px] font-semibold uppercase text-muted-foreground">Total Paid</div>
          <div className="text-xl font-extrabold tabular-money mt-1 text-emerald-brand dark:text-[#5CD3A4]">
            {formatINR(totalPaid)}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-[11px] font-semibold uppercase text-muted-foreground">Balance Due</div>
          <div className="text-xl font-extrabold tabular-money mt-1 text-coral">
            {formatINR(Math.max(0, totalDue - totalPaid))}
          </div>
          {unallocatedCredit > 0 && (
            <div className="text-[10px] font-semibold text-emerald-brand dark:text-[#5CD3A4] mt-0.5 tabular-money">
              Advance Credit: {formatINR(unallocatedCredit)}
            </div>
          )}
        </Card>
        <Card className="p-4">
          <div className="text-[11px] font-semibold uppercase text-muted-foreground">Lift Status</div>
          {lift ? (
            <div className="mt-1 space-y-1">
              <div className="text-sm font-extrabold flex items-center gap-1 text-gold">
                <Trophy className="h-4 w-4" />
                Month {lift.month_number}
              </div>
              <PayoutStatusBadge status={lift.payout_status} />
            </div>
          ) : (
            <div className="text-sm font-semibold text-muted-foreground mt-1">Not lifted yet</div>
          )}
        </Card>
      </div>

      {/* Actions + Interactive 20-Stamp Passbook */}
      <MemberDetailClient
        member={member}
        group={group}
        instalments={instalments}
        liftMonth={lift?.month_number ?? null}
        isOwner={isOwner}
      />

      {/* Nominee & Guarantor */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="p-4 space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <Shield className="h-3.5 w-3.5 text-gold" />
            Nominee
          </div>
          <div className="text-sm font-semibold">{member.nominee_name || "—"}</div>
          <div className="text-xs text-muted-foreground">
            {member.nominee_relation || "Relation not set"} • {member.nominee_phone || "No phone"}
          </div>
        </Card>
        <Card className="p-4 space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <Shield className="h-3.5 w-3.5 text-emerald-brand" />
            Guarantor
          </div>
          <div className="text-sm font-semibold">{member.guarantor_name || "—"}</div>
          <div className="text-xs text-muted-foreground">
            {member.guarantor_phone || "No phone"} {member.guarantor_address ? `• ${member.guarantor_address}` : ""}
          </div>
        </Card>
      </div>

      {/* Payment History */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2">
            <Receipt className="h-4 w-4 text-gold" />
            Payment History ({payments.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {payments.length === 0 ? (
            <p className="text-xs text-muted-foreground py-6 text-center">No payments recorded yet.</p>
          ) : (
            <div className="space-y-2">
              {payments.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-border p-3"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm">{p.receipt_number}</span>
                      <PaymentStatusBadge status={p.status} />
                      <Badge variant="outline">{PAYMENT_METHOD_LABELS[p.method] ?? p.method}</Badge>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {formatDateIN(p.payment_date)}
                      {p.reference_number ? ` • Ref: ${p.reference_number}` : ""}
                      {p.notes ? ` • ${p.notes}` : ""}
                    </div>
                  </div>
                  <div className="flex items-center justify-between sm:justify-end gap-3">
                    <div className="text-base font-extrabold tabular-money">
                      {formatINR(p.amount)}
                    </div>
                    <Link
                      href={`/payments/${p.id}/receipt`}
                      className="text-xs font-bold text-navy dark:text-gold hover:underline"
                    >
                      Receipt →
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
