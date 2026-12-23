import { createServerSupabaseClient } from "@/lib/supabase/server";
import { ReportsView, type ReportsData } from "@/components/reports/reports-view";

export default async function ReportsPage() {
  const supabase = await createServerSupabaseClient();
  const today = new Date().toISOString().slice(0, 10);

  const [payRes, overRes, ledRes, liftRes] = await Promise.all([
    supabase
      .from("payments")
      .select("id, receipt_number, payment_date, method, status, amount, members(name), groups(code)")
      .order("payment_date", { ascending: false })
      .limit(150),
    supabase
      .from("instalments")
      .select("id, month_number, due_date, due_amount, paid_amount, members(name, phone), groups(code)")
      .neq("status", "paid")
      .lt("due_date", today)
      .order("due_date", { ascending: true })
      .limit(150),
    supabase
      .from("instalments")
      .select("id, month_number, due_date, due_amount, paid_amount, status, members(name), groups(code)")
      .order("due_date", { ascending: true })
      .limit(150),
    supabase
      .from("lifts")
      .select("id, month_number, lift_date, payout_amount, paid_out_amount, payout_status, members(name), groups(code)")
      .order("lift_date", { ascending: false })
      .limit(100),
  ]);

  const data: ReportsData = {
    collection: (payRes.data ?? []).map((p) => ({
      id: p.id,
      receipt_number: p.receipt_number,
      date: p.payment_date,
      group: (Array.isArray(p.groups) ? p.groups[0] : p.groups)?.code ?? "",
      member: (Array.isArray(p.members) ? p.members[0] : p.members)?.name ?? "",
      method: p.method,
      status: p.status,
      amount: Number(p.amount),
    })),
    overdue: (overRes.data ?? []).map((i) => {
      const m = Array.isArray(i.members) ? i.members[0] : i.members;
      return {
        id: i.id,
        group: (Array.isArray(i.groups) ? i.groups[0] : i.groups)?.code ?? "",
        member: m?.name ?? "",
        phone: m?.phone ?? "",
        month: i.month_number,
        due_date: i.due_date,
        balance: Math.max(0, Number(i.due_amount) - Number(i.paid_amount)),
      };
    }),
    ledger: (ledRes.data ?? []).map((i) => ({
      id: i.id,
      group: (Array.isArray(i.groups) ? i.groups[0] : i.groups)?.code ?? "",
      member: (Array.isArray(i.members) ? i.members[0] : i.members)?.name ?? "",
      month: i.month_number,
      due_date: i.due_date,
      due: Number(i.due_amount),
      paid: Number(i.paid_amount),
      status: i.status,
    })),
    payouts: (liftRes.data ?? []).map((l) => ({
      id: l.id,
      group: (Array.isArray(l.groups) ? l.groups[0] : l.groups)?.code ?? "",
      member: (Array.isArray(l.members) ? l.members[0] : l.members)?.name ?? "",
      month: l.month_number,
      lift_date: l.lift_date,
      payout: Number(l.payout_amount),
      paid_out: Number(l.paid_out_amount),
      status: l.payout_status,
    })),
  };

  return <ReportsView data={data} />;
}
