import type { Instalment, ReminderCategory, ReminderLanguage } from "@/types/database";

export const DEFAULT_CHIT_SCHEME = {
  chitAmount: 100000,
  durationMonths: 20,
  maxMembers: 20,
  baseInstalment: 5000,
  postLiftInstalment: 6000,
  basePayout: 95000,
  payoutIncrement: 1000,
} as const;

/**
 * Returns the number of days in a calendar month (1-indexed month: 1=Jan .. 12=Dec).
 */
export function getDaysInMonth(year: number, month1To12: number): number {
  return new Date(Date.UTC(year, month1To12, 0)).getUTCDate();
}

/**
 * Computes the due date (YYYY-MM-DD) for a 1-indexed instalment month number,
 * safely clamping dueDay (29-31) to the last day of shorter months (Feb 28/29, Apr/Jun/Sep/Nov 30).
 * Pure UTC arithmetic guarantees zero timezone drift.
 */
export function computeDueDate(startDateIso: string, dueDay: number, monthNumber: number): string {
  if (monthNumber < 1) {
    throw new Error(`monthNumber must be >= 1, got ${monthNumber}`);
  }
  if (dueDay < 1 || dueDay > 31) {
    throw new Error(`dueDay must be between 1 and 31, got ${dueDay}`);
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(startDateIso);
  if (!match) {
    throw new Error(`Invalid startDateIso: ${startDateIso}`);
  }
  const startYear = Number(match[1]);
  const startMonth0 = Number(match[2]) - 1; // 0-indexed
  const totalMonths = startMonth0 + (monthNumber - 1);
  const targetYear = startYear + Math.floor(totalMonths / 12);
  const targetMonth1 = (totalMonths % 12) + 1;
  const maxDay = getDaysInMonth(targetYear, targetMonth1);
  const clampedDay = Math.min(dueDay, maxDay);

  return `${targetYear}-${String(targetMonth1).padStart(2, "0")}-${String(clampedDay).padStart(2, "0")}`;
}

/**
 * Generates the full 20-month (or custom duration) instalment schedule preview for a group.
 */
export function generateInstalmentSchedule(params: {
  startDate: string;
  dueDay: number;
  durationMonths?: number;
  baseInstalment?: number;
  postLiftInstalment?: number;
  liftMonth?: number | null;
}) {
  const duration = params.durationMonths ?? DEFAULT_CHIT_SCHEME.durationMonths;
  const base = params.baseInstalment ?? DEFAULT_CHIT_SCHEME.baseInstalment;
  const postLift = params.postLiftInstalment ?? DEFAULT_CHIT_SCHEME.postLiftInstalment;

  return Array.from({ length: duration }, (_, idx) => {
    const monthNumber = idx + 1;
    const isPostLift = params.liftMonth != null && monthNumber > params.liftMonth;
    return {
      monthNumber,
      dueDate: computeDueDate(params.startDate, params.dueDay, monthNumber),
      dueAmount: isPostLift ? postLift : base,
      isPostLift,
    };
  });
}

/**
 * Computes the payout for a given lift month (1-indexed).
 * Month 1 = ₹95,000, rising ₹1,000 monthly to Month 20 = ₹1,14,000.
 */
export function computePayoutAmount(
  monthNumber: number,
  basePayout: number = DEFAULT_CHIT_SCHEME.basePayout,
  increment: number = DEFAULT_CHIT_SCHEME.payoutIncrement
): number {
  const m = Math.max(1, Math.floor(monthNumber));
  return basePayout + (m - 1) * increment;
}

/**
 * Returns today's local date as YYYY-MM-DD (using India/local date components).
 */
export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Difference in calendar days: (targetIso - baseIso).
 * Negative means targetIso is in the past (overdue).
 */
export function diffCalendarDays(targetIso: string, baseIso: string = getTodayIso()): number {
  const [ty, tm, td] = targetIso.slice(0, 10).split("-").map(Number);
  const [by, bm, bd] = baseIso.slice(0, 10).split("-").map(Number);
  const tMs = Date.UTC(ty, tm - 1, td);
  const bMs = Date.UTC(by, bm - 1, bd);
  return Math.round((tMs - bMs) / 86400000);
}

export type DisplayInstalmentState = "paid" | "overdue" | "due_today" | "partial" | "upcoming" | "review";

export function deriveInstalmentDisplayState(
  inst: Pick<Instalment, "due_date" | "due_amount" | "paid_amount" | "status" | "post_lift_review_needed">,
  todayIso: string = getTodayIso()
): DisplayInstalmentState {
  if (inst.post_lift_review_needed) return "review";
  if (inst.status === "paid" || Number(inst.paid_amount) >= Number(inst.due_amount)) return "paid";
  const days = diffCalendarDays(inst.due_date, todayIso);
  if (days < 0) return "overdue";
  if (days === 0) return "due_today";
  if (inst.status === "partial" || Number(inst.paid_amount) > 0) return "partial";
  return "upcoming";
}

export function deriveReminderCategory(dueDateIso: string, todayIso: string = getTodayIso()): ReminderCategory | null {
  const days = diffCalendarDays(dueDateIso, todayIso);
  if (days < 0) return "overdue";
  if (days === 0) return "due_today";
  if (days <= 3) return "upcoming_3";
  if (days <= 7) return "upcoming_7";
  return null;
}

/**
 * Formats currency in Indian numbering style (e.g., ₹1,00,000).
 */
export function formatINR(amount: number | string | null | undefined, options?: { decimals?: boolean }): string {
  const num = Number(amount ?? 0);
  if (!Number.isFinite(num)) return "₹0";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: options?.decimals ? 2 : 0,
    maximumFractionDigits: options?.decimals ? 2 : 0,
  }).format(num);
}

/**
 * Formats YYYY-MM-DD as readable Indian date (e.g., 15 Jan 2027).
 */
export function formatDateIN(dateIso: string | null | undefined): string {
  if (!dateIso) return "—";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateIso);
  if (!match) return dateIso;
  const d = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
}

/**
 * Normalizes an Indian/international phone number to digits for wa.me links.
 */
export function normalizeWhatsAppNumber(phone: string | null | undefined): string {
  if (!phone) return "";
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildWhatsAppReminderMessage(params: {
  memberName: string;
  groupName: string;
  monthNumber: number;
  amountDue: number;
  dueDate: string;
  category: ReminderCategory;
  language: ReminderLanguage;
}): string {
  const amt = formatINR(params.amountDue);
  const due = formatDateIN(params.dueDate);

  if (params.language === "ta") {
    const statusLine =
      params.category === "overdue"
        ? `காலாவதியாகி உள்ளது (கடைசி தேதி: ${due})`
        : params.category === "due_today"
          ? `இன்று (${due}) செலுத்த வேண்டிய தவணை`
          : `வரும் தேதி: ${due}`;

    return [
      `வணக்கம் ${params.memberName},`,
      ``,
      `குபேரா சிட் ஃபண்ட்ஸ் நினைவூட்டல்`,
      `குழு: ${params.groupName}`,
      `மாதம்: ${params.monthNumber} / 20`,
      `செலுத்த வேண்டிய தொகை: ${amt}`,
      `${statusLine}.`,
      ``,
      `UPI அல்லது நேரடியாக செலுத்திய பிறகு தெரிவிக்கவும். நன்றி!`,
      `Plan Today... Prosper Tomorrow...`,
    ].join("\n");
  }

  const statusLine =
    params.category === "overdue"
      ? `is overdue (due date: ${due})`
      : params.category === "due_today"
        ? `is due today (${due})`
        : `is coming up on ${due}`;

  return [
    `Vanakkam ${params.memberName},`,
    ``,
    `Kubera Chit Funds — Friendly Reminder`,
    `Group: ${params.groupName}`,
    `Month: ${params.monthNumber} / 20`,
    `Pending Amount: ${amt}`,
    `Your instalment ${statusLine}.`,
    ``,
    `Please pay via UPI / Cash / Bank and share the reference number. Thank you!`,
    `Plan Today... Prosper Tomorrow...`,
  ].join("\n");
}

export function buildWhatsAppUrl(phone: string | null | undefined, message: string): string {
  const normalized = normalizeWhatsAppNumber(phone);
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

/**
 * Pure helper to determine which group month is "current" based on startDate and duration.
 */
export function getCurrentGroupMonth(
  startDateIso: string,
  durationMonths: number = DEFAULT_CHIT_SCHEME.durationMonths,
  todayIso: string = getTodayIso()
): number {
  const [sy, sm] = startDateIso.slice(0, 10).split("-").map(Number);
  const [ty, tm] = todayIso.slice(0, 10).split("-").map(Number);
  const diff = (ty - sy) * 12 + (tm - sm) + 1;
  return Math.max(1, Math.min(durationMonths, diff));
}

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cash: "Cash",
  upi: "UPI",
  bank: "Bank Transfer",
  cheque: "Cheque",
  other: "Other",
};

export const PAYOUT_STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  partial: "Partial",
  paid: "Paid",
};
