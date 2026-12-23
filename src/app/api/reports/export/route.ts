import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type ReportType = "collection" | "overdue" | "ledger" | "payouts";

function csvEscape(v: unknown): string {
  const s = String(v ?? "");
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const type = (searchParams.get("type") ?? "collection") as ReportType;
  const format = (searchParams.get("format") ?? "csv").toLowerCase();

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let headers: string[] = [];
  let rows: (string | number)[][] = [];
  const today = new Date().toISOString().slice(0, 10);

  if (type === "collection") {
    headers = ["Receipt No", "Date", "Group", "Slot", "Member", "Method", "Reference", "Status", "Amount (INR)"];
    const { data } = await supabase
      .from("payments")
      .select("receipt_number, payment_date, method, reference_number, status, amount, members(name, slot_number), groups(code)")
      .order("payment_date", { ascending: false });
    rows = (data ?? []).map((p) => {
      const m = Array.isArray(p.members) ? p.members[0] : p.members;
      const g = Array.isArray(p.groups) ? p.groups[0] : p.groups;
      return [
        p.receipt_number,
        p.payment_date,
        g?.code ?? "",
        m?.slot_number ?? "",
        m?.name ?? "",
        p.method,
        p.reference_number ?? "",
        p.status,
        Number(p.amount),
      ];
    });
  } else if (type === "overdue") {
    headers = ["Group", "Slot", "Member", "Phone", "Month", "Due Date", "Due (INR)", "Paid (INR)", "Balance (INR)"];
    const { data } = await supabase
      .from("instalments")
      .select("month_number, due_date, due_amount, paid_amount, status, members(name, phone, slot_number), groups(code)")
      .neq("status", "paid")
      .lt("due_date", today)
      .order("due_date", { ascending: true });
    rows = (data ?? []).map((i) => {
      const m = Array.isArray(i.members) ? i.members[0] : i.members;
      const g = Array.isArray(i.groups) ? i.groups[0] : i.groups;
      const bal = Math.max(0, Number(i.due_amount) - Number(i.paid_amount));
      return [
        g?.code ?? "",
        m?.slot_number ?? "",
        m?.name ?? "",
        m?.phone ?? "",
        i.month_number,
        i.due_date,
        Number(i.due_amount),
        Number(i.paid_amount),
        bal,
      ];
    });
  } else if (type === "ledger") {
    headers = ["Group", "Slot", "Member", "Month", "Due Date", "Due (INR)", "Paid (INR)", "Status", "Post-Lift"];
    const { data } = await supabase
      .from("instalments")
      .select("month_number, due_date, due_amount, paid_amount, status, is_post_lift, members(name, slot_number), groups(code)")
      .order("due_date", { ascending: true });
    rows = (data ?? []).map((i) => {
      const m = Array.isArray(i.members) ? i.members[0] : i.members;
      const g = Array.isArray(i.groups) ? i.groups[0] : i.groups;
      return [
        g?.code ?? "",
        m?.slot_number ?? "",
        m?.name ?? "",
        i.month_number,
        i.due_date,
        Number(i.due_amount),
        Number(i.paid_amount),
        i.status,
        i.is_post_lift ? "Yes" : "No",
      ];
    });
  } else if (type === "payouts") {
    headers = ["Group", "Month", "Slot", "Member", "Lift Date", "Payout (INR)", "Paid Out (INR)", "Status", "Method", "Reference"];
    const { data } = await supabase
      .from("lifts")
      .select("month_number, lift_date, payout_amount, paid_out_amount, payout_status, payout_method, payout_reference, members(name, slot_number), groups(code)")
      .order("lift_date", { ascending: false });
    rows = (data ?? []).map((l) => {
      const m = Array.isArray(l.members) ? l.members[0] : l.members;
      const g = Array.isArray(l.groups) ? l.groups[0] : l.groups;
      return [
        g?.code ?? "",
        l.month_number,
        m?.slot_number ?? "",
        m?.name ?? "",
        l.lift_date,
        Number(l.payout_amount),
        Number(l.paid_out_amount),
        l.payout_status,
        l.payout_method ?? "",
        l.payout_reference ?? "",
      ];
    });
  }

  const filename = `kubera-${type}-${today}`;

  if (format === "xlsx") {
    const wb = new ExcelJS.Workbook();
    wb.creator = "Kubera Chit Funds";
    const ws = wb.addWorksheet(type.toUpperCase());

    ws.addRow([`Kubera Chit Funds — ${type.toUpperCase()} Report (${today})`]);
    ws.mergeCells(1, 1, 1, headers.length);
    const titleCell = ws.getCell(1, 1);
    titleCell.font = { bold: true, size: 13, color: { argb: "FF0B2259" } };

    const headerRow = ws.addRow(headers);
    headerRow.font = { bold: true, color: { argb: "FFFAF8F2" } };
    headerRow.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0B2259" } };

    rows.forEach((r) => ws.addRow(r));
    ws.columns.forEach((col) => {
      col.width = 16;
    });

    const buffer = await wb.xlsx.writeBuffer();
    return new NextResponse(buffer as ArrayBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}.xlsx"`,
      },
    });
  }

  const csvLines = [headers.map(csvEscape).join(","), ...rows.map((r) => r.map(csvEscape).join(","))];
  return new NextResponse("\uFEFF" + csvLines.join("\r\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}.csv"`,
    },
  });
}
