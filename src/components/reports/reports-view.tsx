"use client";

import { useState } from "react";
import { Download, FileSpreadsheet, FileText } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatDateIN, formatINR } from "@/lib/domain/chit";

type TabKey = "collection" | "overdue" | "ledger" | "payouts";

export interface ReportsData {
  collection: Array<{ id: string; receipt_number: string; date: string; group: string; member: string; method: string; status: string; amount: number }>;
  overdue: Array<{ id: string; group: string; member: string; phone: string; month: number; due_date: string; balance: number }>;
  ledger: Array<{ id: string; group: string; member: string; month: number; due_date: string; due: number; paid: number; status: string }>;
  payouts: Array<{ id: string; group: string; member: string; month: number; lift_date: string; payout: number; paid_out: number; status: string }>;
}

const TABS: { key: TabKey; label: string }[] = [
  { key: "collection", label: "Collection" },
  { key: "overdue", label: "Overdue" },
  { key: "ledger", label: "Ledger" },
  { key: "payouts", label: "Payouts" },
];

export function ReportsView({ data }: { data: ReportsData }) {
  const [tab, setTab] = useState<TabKey>("collection");

  function exportFile(format: "csv" | "xlsx") {
    window.location.href = `/api/reports/export?type=${tab}&format=${format}`;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold">Reports &amp; Exports</h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Collection, Overdue, Ledger, and Payouts — export to CSV or styled Excel (.xlsx).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => exportFile("csv")}>
            <FileText className="h-4 w-4" />
            CSV
          </Button>
          <Button variant="gold" size="sm" onClick={() => exportFile("xlsx")}>
            <FileSpreadsheet className="h-4 w-4" />
            Excel (.xlsx)
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
              tab === t.key
                ? "bg-navy text-gold border-navy dark:bg-gold dark:text-navy-deep"
                : "bg-card border-border text-foreground hover:bg-secondary"
            }`}
          >
            {t.label} ({data[t.key].length})
          </button>
        ))}
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-base capitalize">{tab} Report</CardTitle>
          <button
            type="button"
            onClick={() => exportFile("xlsx")}
            className="text-xs font-bold text-navy dark:text-gold inline-flex items-center gap-1 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Download
          </button>
        </CardHeader>
        <CardContent>
          {tab === "collection" && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-[11px] uppercase text-muted-foreground">
                    <th className="py-2 pr-3">Receipt</th>
                    <th className="py-2 px-3">Date</th>
                    <th className="py-2 px-3">Member</th>
                    <th className="py-2 px-3">Method</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 pl-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.collection.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2.5 pr-3 font-mono font-bold">{r.receipt_number}</td>
                      <td className="py-2.5 px-3">{formatDateIN(r.date)}</td>
                      <td className="py-2.5 px-3">{r.member} <span className="text-muted-foreground">({r.group})</span></td>
                      <td className="py-2.5 px-3 uppercase">{r.method}</td>
                      <td className="py-2.5 px-3 capitalize">{r.status.replace("_", " ")}</td>
                      <td className="py-2.5 pl-3 text-right font-bold tabular-money">{formatINR(r.amount)}</td>
                    </tr>
                  ))}
                  {data.collection.length === 0 && (
                    <tr><td colSpan={6} className="py-8 text-center text-muted-foreground">No records yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {tab === "overdue" && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-[11px] uppercase text-muted-foreground">
                    <th className="py-2 pr-3">Member</th>
                    <th className="py-2 px-3">Phone</th>
                    <th className="py-2 px-3">Month</th>
                    <th className="py-2 px-3">Due Date</th>
                    <th className="py-2 pl-3 text-right">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.overdue.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2.5 pr-3 font-semibold">{r.member} <span className="text-muted-foreground">({r.group})</span></td>
                      <td className="py-2.5 px-3 tabular-money">{r.phone}</td>
                      <td className="py-2.5 px-3">M{r.month}</td>
                      <td className="py-2.5 px-3 text-coral font-semibold">{formatDateIN(r.due_date)}</td>
                      <td className="py-2.5 pl-3 text-right font-bold tabular-money text-coral">{formatINR(r.balance)}</td>
                    </tr>
                  ))}
                  {data.overdue.length === 0 && (
                    <tr><td colSpan={5} className="py-8 text-center text-muted-foreground">Zero overdue instalments!</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {tab === "ledger" && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-[11px] uppercase text-muted-foreground">
                    <th className="py-2 pr-3">Member</th>
                    <th className="py-2 px-3">Month</th>
                    <th className="py-2 px-3">Due Date</th>
                    <th className="py-2 px-3 text-right">Due</th>
                    <th className="py-2 px-3 text-right">Paid</th>
                    <th className="py-2 pl-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.ledger.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2.5 pr-3 font-semibold">{r.member} <span className="text-muted-foreground">({r.group})</span></td>
                      <td className="py-2.5 px-3">M{r.month}</td>
                      <td className="py-2.5 px-3">{formatDateIN(r.due_date)}</td>
                      <td className="py-2.5 px-3 text-right tabular-money">{formatINR(r.due)}</td>
                      <td className="py-2.5 px-3 text-right tabular-money text-emerald-brand dark:text-[#5CD3A4]">{formatINR(r.paid)}</td>
                      <td className="py-2.5 pl-3 capitalize">{r.status}</td>
                    </tr>
                  ))}
                  {data.ledger.length === 0 && (
                    <tr><td colSpan={6} className="py-8 text-center text-muted-foreground">No ledger entries yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {tab === "payouts" && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-[11px] uppercase text-muted-foreground">
                    <th className="py-2 pr-3">Group / Month</th>
                    <th className="py-2 px-3">Member</th>
                    <th className="py-2 px-3">Lift Date</th>
                    <th className="py-2 px-3 text-right">Payout</th>
                    <th className="py-2 px-3 text-right">Paid Out</th>
                    <th className="py-2 pl-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.payouts.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2.5 pr-3 font-semibold">{r.group} • M{r.month}</td>
                      <td className="py-2.5 px-3">{r.member}</td>
                      <td className="py-2.5 px-3">{formatDateIN(r.lift_date)}</td>
                      <td className="py-2.5 px-3 text-right tabular-money">{formatINR(r.payout)}</td>
                      <td className="py-2.5 px-3 text-right tabular-money text-emerald-brand dark:text-[#5CD3A4]">{formatINR(r.paid_out)}</td>
                      <td className="py-2.5 pl-3 capitalize">{r.status}</td>
                    </tr>
                  ))}
                  {data.payouts.length === 0 && (
                    <tr><td colSpan={6} className="py-8 text-center text-muted-foreground">No payouts recorded yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
