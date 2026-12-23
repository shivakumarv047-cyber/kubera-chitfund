import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Coins, CheckCircle2 } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { formatDateIN, formatINR, PAYMENT_METHOD_LABELS } from "@/lib/domain/chit";
import { PaymentStatusBadge } from "@/components/ui/status-badge";
import { PrintReceiptButton } from "@/components/payments/print-receipt-button";

export default async function ReceiptPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createServerSupabaseClient();

  const [payRes, allocRes] = await Promise.all([
    supabase
      .from("payments")
      .select("*, members(name, phone, slot_number, address), groups(name, code, chit_amount)")
      .eq("id", id)
      .single(),
    supabase
      .from("payment_allocations")
      .select("allocated_amount, instalments(month_number, due_date, due_amount)")
      .eq("payment_id", id),
  ]);

  if (!payRes.data) notFound();
  const p = payRes.data;
  const member = Array.isArray(p.members) ? p.members[0] : p.members;
  const group = Array.isArray(p.groups) ? p.groups[0] : p.groups;
  const allocs = allocRes.data ?? [];

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <div className="flex items-center justify-between gap-2 no-print">
        <Link
          href="/payments"
          className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Payments
        </Link>
        <PrintReceiptButton />
      </div>

      <div className="receipt-sheet rounded-2xl border-2 border-navy/20 bg-white text-[#0B2259] overflow-hidden shadow-lg">
        <div className="treasury-accent-bar h-2 w-full" />
        <div className="p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5DEC9] pb-5">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-2xl bg-[#0B2259] text-[#F2B522] flex items-center justify-center shrink-0">
                <Coins className="h-6 w-6" />
              </div>
              <div>
                <h1 className="font-display text-2xl font-bold text-[#0B2259]">
                  Kubera Chit Funds
                </h1>
                <p className="text-xs font-semibold text-[#118A5B]">
                  Plan Today... Prosper Tomorrow...
                </p>
                <p className="text-[11px] text-[#506082]">குபேரா சிட் ஃபண்ட்ஸ் • Official Receipt</p>
              </div>
            </div>
            <div className="sm:text-right space-y-1">
              <div className="font-mono text-sm font-bold text-[#0B2259]">{p.receipt_number}</div>
              <div className="text-xs text-[#506082]">{formatDateIN(p.payment_date)}</div>
              <div className="flex sm:justify-end">
                <PaymentStatusBadge status={p.status} />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#506082]">
                Received From
              </div>
              <div className="font-bold text-base">{member?.name ?? "Member"}</div>
              <div className="text-xs text-[#506082]">
                Phone: {member?.phone || "—"}
              </div>
              {member?.address && (
                <div className="text-xs text-[#506082]">{member.address}</div>
              )}
            </div>
            <div className="space-y-1 sm:text-right">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#506082]">
                Group Details
              </div>
              <div className="font-bold">{group?.name ?? "Chit Group"}</div>
              <div className="text-xs text-[#506082]">
                Code: {group?.code} • Slot #{member?.slot_number}
              </div>
              <div className="text-xs text-[#506082]">
                Method: {PAYMENT_METHOD_LABELS[p.method] ?? p.method}
                {p.reference_number ? ` • Ref: ${p.reference_number}` : ""}
              </div>
            </div>
          </div>

          {/* Highlighted Amount Box */}
          <div className="rounded-xl bg-[#FAF8F2] border border-[#E5DEC9] p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-[#118A5B]" />
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#506082]">
                  Amount {p.status === "confirmed" ? "Received" : "Submitted"}
                </div>
                {Number(p.unallocated_amount) > 0 && (
                  <div className="text-[11px] text-[#118A5B] font-semibold">
                    Includes {formatINR(p.unallocated_amount)} advance credit
                  </div>
                )}
              </div>
            </div>
            <div className="text-3xl font-extrabold tabular-money text-[#0B2259]">
              {formatINR(p.amount)}
            </div>
          </div>

          {/* Allocation breakdown */}
          {allocs.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-[#506082]">
                Applied to Instalments
              </div>
              <table className="w-full text-xs border border-[#E5DEC9] rounded-xl overflow-hidden">
                <thead className="bg-[#FAF8F2]">
                  <tr className="text-left text-[#506082]">
                    <th className="py-2 px-3">Month</th>
                    <th className="py-2 px-3">Due Date</th>
                    <th className="py-2 px-3 text-right">Instalment Due</th>
                    <th className="py-2 px-3 text-right">Allocated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5DEC9]">
                  {allocs.map((a, idx) => {
                    const inst = Array.isArray(a.instalments) ? a.instalments[0] : a.instalments;
                    return (
                      <tr key={idx}>
                        <td className="py-2 px-3 font-bold">Month {inst?.month_number ?? "—"}</td>
                        <td className="py-2 px-3">{formatDateIN(inst?.due_date)}</td>
                        <td className="py-2 px-3 text-right tabular-money">{formatINR(inst?.due_amount)}</td>
                        <td className="py-2 px-3 text-right font-bold tabular-money text-[#118A5B]">
                          {formatINR(a.allocated_amount)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {p.notes && (
            <div className="text-xs text-[#506082] bg-[#FAF8F2] p-3 rounded-xl">
              <strong>Notes:</strong> {p.notes}
            </div>
          )}

          <div className="border-t border-[#E5DEC9] pt-4 flex items-end justify-between text-[11px] text-[#506082]">
            <div>
              <p>Computer-generated treasury receipt.</p>
              <p>Thank you for your timely contribution!</p>
            </div>
            <div className="text-right">
              <div className="font-bold text-[#0B2259]">Authorized Signatory</div>
              <div>Kubera Chit Funds</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
