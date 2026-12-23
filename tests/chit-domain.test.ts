import { describe, it, expect } from "vitest";
import {
  computeDueDate,
  computePayoutAmount,
  generateInstalmentSchedule,
  deriveInstalmentDisplayState,
  deriveReminderCategory,
  buildWhatsAppReminderMessage,
  buildWhatsAppUrl,
  formatINR,
} from "@/lib/domain/chit";

describe("Chit Fund Scheme Calculations", () => {
  it("computes exact payouts from month 1 (₹95,000) to month 20 (₹1,14,000)", () => {
    expect(computePayoutAmount(1)).toBe(95000);
    expect(computePayoutAmount(2)).toBe(96000);
    expect(computePayoutAmount(10)).toBe(104000);
    expect(computePayoutAmount(20)).toBe(114000);
  });

  it("handles short-month due dates (29, 30, 31) including leap and non-leap February", () => {
    // Starting Jan 2027 (non-leap year 2027, leap year 2028)
    expect(computeDueDate("2027-01-31", 31, 1)).toBe("2027-01-31");
    expect(computeDueDate("2027-01-31", 31, 2)).toBe("2027-02-28"); // non-leap Feb
    expect(computeDueDate("2027-01-31", 31, 3)).toBe("2027-03-31");
    expect(computeDueDate("2027-01-31", 31, 4)).toBe("2027-04-30");
    expect(computeDueDate("2027-01-31", 31, 14)).toBe("2028-02-29"); // leap year Feb!

    // Due day 29
    expect(computeDueDate("2027-01-29", 29, 2)).toBe("2027-02-28");
    expect(computeDueDate("2028-01-29", 29, 2)).toBe("2028-02-29");

    // Due day 30
    expect(computeDueDate("2027-01-30", 30, 2)).toBe("2027-02-28");
    expect(computeDueDate("2027-01-30", 30, 4)).toBe("2027-04-30");
    expect(computeDueDate("2027-01-30", 30, 5)).toBe("2027-05-30");
  });

  it("generates 20 instalments with ₹5,000 up to lift month and ₹6,000 afterwards", () => {
    const schedule = generateInstalmentSchedule({
      startDate: "2027-01-10",
      dueDay: 10,
      liftMonth: 5,
    });
    expect(schedule).toHaveLength(20);
    expect(schedule.slice(0, 5).every((s) => s.dueAmount === 5000 && !s.isPostLift)).toBe(true);
    expect(schedule.slice(5).every((s) => s.dueAmount === 6000 && s.isPostLift)).toBe(true);
    expect(schedule[0].dueDate).toBe("2027-01-10");
    expect(schedule[19].dueDate).toBe("2028-08-10");
  });

  it("derives reminder categories and display states accurately", () => {
    const today = "2027-03-10";
    expect(deriveReminderCategory("2027-03-09", today)).toBe("overdue");
    expect(deriveReminderCategory("2027-03-10", today)).toBe("due_today");
    expect(deriveReminderCategory("2027-03-12", today)).toBe("upcoming_3");
    expect(deriveReminderCategory("2027-03-17", today)).toBe("upcoming_7");
    expect(deriveReminderCategory("2027-03-18", today)).toBeNull();

    expect(
      deriveInstalmentDisplayState(
        {
          due_date: "2027-03-01",
          due_amount: 5000,
          paid_amount: 5000,
          status: "paid",
          post_lift_review_needed: true,
        },
        today
      )
    ).toBe("review");

    expect(
      deriveInstalmentDisplayState(
        {
          due_date: "2027-03-01",
          due_amount: 5000,
          paid_amount: 2000,
          status: "partial",
          post_lift_review_needed: false,
        },
        today
      )
    ).toBe("overdue");
  });

  it("formats INR and builds bilingual Tamil & English wa.me links", () => {
    expect(formatINR(100000)).toContain("1,00,000");

    const enMsg = buildWhatsAppReminderMessage({
      memberName: "Arjun",
      groupName: "Gold Group A",
      monthNumber: 3,
      amountDue: 5000,
      dueDate: "2027-03-15",
      category: "due_today",
      language: "en",
    });
    expect(enMsg).toContain("Kubera Chit Funds");
    expect(enMsg).toContain("Plan Today... Prosper Tomorrow...");

    const taMsg = buildWhatsAppReminderMessage({
      memberName: "கார்த்திக்",
      groupName: "தங்கம் குழு",
      monthNumber: 3,
      amountDue: 6000,
      dueDate: "2027-03-15",
      category: "overdue",
      language: "ta",
    });
    expect(taMsg).toContain("குபேரா சிட் ஃபண்ட்ஸ்");
    expect(taMsg).toContain("காலாவதியாகி உள்ளது");

    const url = buildWhatsAppUrl("9876543210", enMsg);
    expect(url.startsWith("https://wa.me/919876543210?text=")).toBe(true);
  });
});
