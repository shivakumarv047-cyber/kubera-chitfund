import { describe, it, expect, beforeAll } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import path from "node:path";

/**
 * Real PostgreSQL integration test suite running our EXACT Supabase migration
 * (`supabase/migrations/0001_initial_schema.sql`) inside PGlite, verifying:
 * - Auto-creation of 20 instalments on enrolment
 * - Short-month due dates (29-31) including leap year Feb 29
 * - Partial & multi-month advance payments with balance recalculation
 * - Edit & void/undo payments
 * - Lift updating later unpaid/partial instalments (₹5,000 -> ₹6,000)
 * - Lift NEVER silently changing already-paid instalments (flags review instead!)
 * - One lift per month per group & one lift per member constraints
 * - Member UPI pending confirmation workflow (counts ONLY after owner confirms)
 * - Row Level Security (RLS): members cannot read others' data, staff cannot DELETE
 * - Immutable audit logs
 */
describe("Postgres Schema, Triggers, Business Logic & RLS", () => {
  let db: PGlite;

  const OWNER_ID = "11111111-1111-1111-1111-111111111111";
  const STAFF_ID = "22222222-2222-2222-2222-222222222222";
  const MEMBER_A_USER_ID = "33333333-3333-3333-3333-333333333333";
  const MEMBER_B_USER_ID = "44444444-4444-4444-4444-444444444444";

  let groupId: string;
  let memberAId: string;
  let memberBId: string;

  async function asUser(userId: string | null, fn: () => Promise<void>) {
    if (userId) {
      await db.exec(`SET LOCAL ROLE authenticated;`);
      await db.exec(`SELECT set_config('request.jwt.claim.sub', '${userId}', true);`);
    } else {
      await db.exec(`RESET ROLE;`);
      await db.exec(`SELECT set_config('request.jwt.claim.sub', '', true);`);
    }
    try {
      await fn();
    } finally {
      await db.exec(`RESET ROLE;`);
      await db.exec(`SELECT set_config('request.jwt.claim.sub', '', true);`);
    }
  }

  beforeAll(async () => {
    db = new PGlite();

    // Minimal Supabase auth shim for PGlite so the exact production migration executes verbatim
    await db.exec(`
      DO $$ BEGIN
        CREATE ROLE authenticated NOLOGIN;
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;

      CREATE SCHEMA IF NOT EXISTS auth;

      CREATE TABLE IF NOT EXISTS auth.users (
        id uuid PRIMARY KEY,
        email text,
        raw_user_meta_data jsonb DEFAULT '{}'::jsonb
      );

      CREATE OR REPLACE FUNCTION auth.uid()
      RETURNS uuid
      LANGUAGE sql
      STABLE
      AS $$
        SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid;
      $$;

      GRANT USAGE ON SCHEMA auth TO authenticated;
      GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated;
    `);

    const migrationSql = fs.readFileSync(
      path.resolve(__dirname, "../supabase/migrations/0001_initial_schema.sql"),
      "utf-8"
    );
    await db.exec(migrationSql);

    // Seed auth users (handle_new_user trigger automatically creates profiles as 'member')
    await db.exec(`
      INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
        ('${OWNER_ID}', 'owner@kubera.test', '{"full_name":"Kubera Owner"}'),
        ('${STAFF_ID}', 'staff@kubera.test', '{"full_name":"Staff One"}'),
        ('${MEMBER_A_USER_ID}', 'arjun@kubera.test', '{"full_name":"Arjun"}'),
        ('${MEMBER_B_USER_ID}', 'priya@kubera.test', '{"full_name":"Priya"}');

      UPDATE public.profiles SET role = 'owner' WHERE id = '${OWNER_ID}';
      UPDATE public.profiles SET role = 'staff' WHERE id = '${STAFF_ID}';
    `);

    // Create group starting Jan 31, 2027 with due_day = 31 (tests short months + leap year Feb 2028)
    const gRes = await db.query<{ id: string }>(
      `INSERT INTO public.groups (code, name, start_date, due_day)
       VALUES ('KCF-A1', 'Lakshmi Gold A1', '2027-01-31', 31)
       RETURNING id;`
    );
    groupId = gRes.rows[0].id;

    // Enroll Member A (slot 1) and Member B (slot 2)
    const mARes = await db.query<{ id: string }>(
      `INSERT INTO public.members (group_id, auth_user_id, slot_number, name, phone, whatsapp)
       VALUES ($1, $2, 1, 'Arjun Kumar', '9876543210', '9876543210')
       RETURNING id;`,
      [groupId, MEMBER_A_USER_ID]
    );
    memberAId = mARes.rows[0].id;

    const mBRes = await db.query<{ id: string }>(
      `INSERT INTO public.members (group_id, auth_user_id, slot_number, name, phone, whatsapp)
       VALUES ($1, $2, 2, 'Priya Sundar', '9876543211', '9876543211')
       RETURNING id;`,
      [groupId, MEMBER_B_USER_ID]
    );
    memberBId = mBRes.rows[0].id;
  });

  it("auto-creates exactly 20 instalments with short-month due dates clamped (incl. leap Feb 29)", async () => {
    const res = await db.query<{ month_number: number; due_date: string; due_amount: string }>(
      `SELECT month_number, due_date::text, due_amount::text
       FROM public.instalments
       WHERE member_id = $1
       ORDER BY month_number ASC;`,
      [memberAId]
    );
    expect(res.rows).toHaveLength(20);
    expect(res.rows[0].due_date).toBe("2027-01-31");
    expect(res.rows[1].due_date).toBe("2027-02-28"); // non-leap Feb
    expect(res.rows[2].due_date).toBe("2027-03-31");
    expect(res.rows[3].due_date).toBe("2027-04-30");
    expect(res.rows[13].due_date).toBe("2028-02-29"); // leap year Feb 2028!
    expect(res.rows.every((r) => Number(r.due_amount) === 5000)).toBe(true);
  });

  it("handles partial and multi-month advance payments with accurate balance recalculation", async () => {
    // 1. Partial payment of ₹2,000 for Member A
    await db.query(
      `SELECT * FROM public.record_payment($1, 2000, 'cash', '2027-01-10', NULL, 'Partial Jan');`,
      [memberAId]
    );

    let inst = await db.query<{ month_number: number; paid_amount: string; status: string }>(
      `SELECT month_number, paid_amount::text, status::text
       FROM public.instalments
       WHERE member_id = $1 AND month_number <= 4
       ORDER BY month_number;`,
      [memberAId]
    );
    expect(Number(inst.rows[0].paid_amount)).toBe(2000);
    expect(inst.rows[0].status).toBe("partial");
    expect(Number(inst.rows[1].paid_amount)).toBe(0);

    // 2. Advance payment of ₹10,500 (finishes M1 ₹3,000 + fills M2 ₹5,000 + partial M3 ₹2,500!)
    const pay2 = await db.query<{ id: string }>(
      `SELECT id FROM public.record_payment($1, 10500, 'bank', '2027-01-15', 'UTR123456', 'Advance');`,
      [memberAId]
    );

    inst = await db.query<{ month_number: number; paid_amount: string; status: string }>(
      `SELECT month_number, paid_amount::text, status::text
       FROM public.instalments
       WHERE member_id = $1 AND month_number <= 4
       ORDER BY month_number;`,
      [memberAId]
    );
    expect(inst.rows[0]).toMatchObject({ month_number: 1, paid_amount: "5000.00", status: "paid" });
    expect(inst.rows[1]).toMatchObject({ month_number: 2, paid_amount: "5000.00", status: "paid" });
    expect(inst.rows[2]).toMatchObject({ month_number: 3, paid_amount: "2500.00", status: "partial" });
    expect(inst.rows[3]).toMatchObject({ month_number: 4, paid_amount: "0.00", status: "pending" });

    // 3. Edit that payment down to ₹8,000 -> M1 paid, M2 paid, M3 back to pending!
    await db.query(
      `SELECT * FROM public.update_payment($1, 8000, 'bank', '2027-01-15', 'UTR123456', 'Edited');`,
      [pay2.rows[0].id]
    );
    inst = await db.query<{ month_number: number; paid_amount: string; status: string }>(
      `SELECT month_number, paid_amount::text, status::text
       FROM public.instalments
       WHERE member_id = $1 AND month_number <= 3
       ORDER BY month_number;`,
      [memberAId]
    );
    expect(inst.rows[0]).toMatchObject({ month_number: 1, paid_amount: "5000.00", status: "paid" });
    expect(inst.rows[1]).toMatchObject({ month_number: 2, paid_amount: "5000.00", status: "paid" });
    expect(inst.rows[2]).toMatchObject({ month_number: 3, paid_amount: "0.00", status: "pending" });

    // 4. Void/undo that payment -> M1 goes back to partial ₹2,000, M2 pending!
    await db.query(`SELECT * FROM public.void_payment($1, 'Entered in error');`, [pay2.rows[0].id]);
    inst = await db.query<{ month_number: number; paid_amount: string; status: string }>(
      `SELECT month_number, paid_amount::text, status::text
       FROM public.instalments
       WHERE member_id = $1 AND month_number <= 3
       ORDER BY month_number;`,
      [memberAId]
    );
    expect(inst.rows[0]).toMatchObject({ month_number: 1, paid_amount: "2000.00", status: "partial" });
    expect(inst.rows[1]).toMatchObject({ month_number: 2, paid_amount: "0.00", status: "pending" });
  });

  it("changes post-lift unpaid instalments to ₹6,000 and NEVER silently alters already-paid instalments", async () => {
    // Member B pays months 1, 2, AND 3 in advance (₹15,000) BEFORE lifting in month 2!
    await db.query(
      `SELECT * FROM public.record_payment($1, 15000, 'upi', '2027-01-20', 'ADVUPI001', '3 months advance');`,
      [memberBId]
    );

    // Owner records Member B lift at month 2 -> payout = 95,000 + 1,000 = ₹96,000
    const liftRes = await db.query<{ result: { updated_instalments: number; flagged_paid_instalments: number; lift: { payout_amount: number } } }>(
      `SELECT public.record_lift($1, $2, 2, '2027-02-28', 50000, 'bank', 'PAYOUT01', '2027-02-28', 'Partial payout') AS result;`,
      [groupId, memberBId]
    );

    expect(liftRes.rows[0].result.lift.payout_amount).toBe(96000);
    expect(liftRes.rows[0].result.flagged_paid_instalments).toBe(1); // Month 3 was already paid!
    expect(liftRes.rows[0].result.updated_instalments).toBe(17); // Months 4..20 updated to ₹6,000

    const inst = await db.query<{
      month_number: number;
      due_amount: string;
      paid_amount: string;
      status: string;
      post_lift_review_needed: boolean;
      post_lift_difference: string;
    }>(
      `SELECT month_number, due_amount::text, paid_amount::text, status::text, post_lift_review_needed, post_lift_difference::text
       FROM public.instalments
       WHERE member_id = $1 AND month_number IN (1, 2, 3, 4, 20)
       ORDER BY month_number;`,
      [memberBId]
    );

    // M1 & M2 remain ₹5,000 paid
    expect(inst.rows[0]).toMatchObject({ month_number: 1, due_amount: "5000.00", status: "paid", post_lift_review_needed: false });
    expect(inst.rows[1]).toMatchObject({ month_number: 2, due_amount: "5000.00", status: "paid", post_lift_review_needed: false });
    // M3 was ALREADY PAID -> NOT silently mutated! Flagged for review with ₹1,000 diff.
    expect(inst.rows[2]).toMatchObject({
      month_number: 3,
      due_amount: "5000.00",
      paid_amount: "5000.00",
      status: "paid",
      post_lift_review_needed: true,
      post_lift_difference: "1000.00",
    });
    // M4..M20 updated to ₹6,000
    expect(inst.rows[3]).toMatchObject({ month_number: 4, due_amount: "6000.00", status: "pending" });
    expect(inst.rows[4]).toMatchObject({ month_number: 20, due_amount: "6000.00", status: "pending" });

    // Owner explicitly applies adjustment to Month 3 -> due becomes ₹6,000, status becomes partial (₹5,000 paid)
    const m3Res = await db.query<{ id: string }>(
      `SELECT id FROM public.instalments WHERE member_id = $1 AND month_number = 3;`,
      [memberBId]
    );
    await db.query(`SELECT * FROM public.apply_post_lift_adjustment($1);`, [m3Res.rows[0].id]);

    const m3After = await db.query<{ due_amount: string; status: string; post_lift_review_needed: boolean }>(
      `SELECT due_amount::text, status::text, post_lift_review_needed FROM public.instalments WHERE id = $1;`,
      [m3Res.rows[0].id]
    );
    expect(m3After.rows[0]).toMatchObject({ due_amount: "6000.00", status: "partial", post_lift_review_needed: false });

    // Enforce one lift per month per group
    await expect(
      db.query(`SELECT public.record_lift($1, $2, 2, '2027-02-28');`, [groupId, memberAId])
    ).rejects.toThrow();

    // Enforce one lift per member
    await expect(
      db.query(`SELECT public.record_lift($1, $2, 5, '2027-05-31');`, [groupId, memberBId])
    ).rejects.toThrow();
  });

  async function expectSqlError(sql: string, params?: unknown[]) {
    await db.exec("SAVEPOINT sp_expect_err;");
    try {
      await db.query(sql, params);
      throw new Error(`Expected SQL error for: ${sql}`);
    } catch (err) {
      await db.exec("ROLLBACK TO SAVEPOINT sp_expect_err;");
      if (err instanceof Error && err.message.startsWith("Expected SQL error for:")) {
        throw err;
      }
      // expected error occurred and savepoint cleanly rolled back
    } finally {
      await db.exec("RELEASE SAVEPOINT sp_expect_err;");
    }
  }

  it("enforces member data isolation, staff no-delete, UPI confirmation, and audit immutability via RLS", async () => {
    // Member A can only see their OWN member row, instalments, payments, lifts
    await db.exec("BEGIN;");
    await asUser(MEMBER_A_USER_ID, async () => {
      const members = await db.query<{ id: string }>(`SELECT id FROM public.members;`);
      expect(members.rows.map((r) => r.id)).toEqual([memberAId]);

      const instOther = await db.query<{ id: string }>(
        `SELECT id FROM public.instalments WHERE member_id = $1;`,
        [memberBId]
      );
      expect(instOther.rows).toHaveLength(0);

      const liftsOther = await db.query<{ id: string }>(
        `SELECT id FROM public.lifts WHERE member_id = $1;`,
        [memberBId]
      );
      expect(liftsOther.rows).toHaveLength(0);

      // Member A submits UPI payment -> MUST be pending_confirmation (does NOT count yet!)
      const pendingPay = await db.query<{ id: string; status: string }>(
        `SELECT id, status::text FROM public.record_payment($1, 3000, 'upi', '2027-01-25', 'UPIUTR999999');`,
        [memberAId]
      );
      expect(pendingPay.rows[0].status).toBe("pending_confirmation");

      // Balance must STILL be ₹2,000 (not ₹5,000) because owner hasn't confirmed!
      const m1Bal = await db.query<{ paid_amount: string }>(
        `SELECT paid_amount::text FROM public.instalments WHERE member_id = $1 AND month_number = 1;`,
        [memberAId]
      );
      expect(Number(m1Bal.rows[0].paid_amount)).toBe(2000);

      // Member A CANNOT confirm their own payment
      await expectSqlError(`SELECT * FROM public.confirm_payment($1);`, [pendingPay.rows[0].id]);

      // Member A CANNOT self-escalate role to owner
      await expectSqlError(`UPDATE public.profiles SET role = 'owner' WHERE id = $1;`, [MEMBER_A_USER_ID]);
    });
    await db.exec("COMMIT;");

    // Get the pending UPI payment ID
    const pending = await db.query<{ id: string }>(
      `SELECT id FROM public.payments WHERE member_id = $1 AND status = 'pending_confirmation' LIMIT 1;`,
      [memberAId]
    );
    expect(pending.rows).toHaveLength(1);

    // Staff CANNOT delete members or groups or payments, and CANNOT confirm pending UPI or record lifts
    await db.exec("BEGIN;");
    await asUser(STAFF_ID, async () => {
      const delMember = await db.query(`DELETE FROM public.members WHERE id = $1 RETURNING id;`, [memberAId]);
      expect(delMember.rows).toHaveLength(0);

      const delGroup = await db.query(`DELETE FROM public.groups WHERE id = $1 RETURNING id;`, [groupId]);
      expect(delGroup.rows).toHaveLength(0);

      await expectSqlError(`SELECT * FROM public.confirm_payment($1);`, [pending.rows[0].id]);
      await expectSqlError(`SELECT public.record_lift($1, $2, 6, '2027-06-30');`, [groupId, memberAId]);
    });
    await db.exec("COMMIT;");

    // Owner confirms Member A's pending UPI payment -> NOW balance increases from ₹2,000 to ₹5,000 (paid)!
    await db.exec("BEGIN;");
    await asUser(OWNER_ID, async () => {
      const confirmed = await db.query<{ status: string }>(
        `SELECT status::text FROM public.confirm_payment($1);`,
        [pending.rows[0].id]
      );
      expect(confirmed.rows[0].status).toBe("confirmed");

      const m1After = await db.query<{ paid_amount: string; status: string }>(
        `SELECT paid_amount::text, status::text FROM public.instalments WHERE member_id = $1 AND month_number = 1;`,
        [memberAId]
      );
      expect(m1After.rows[0]).toMatchObject({ paid_amount: "5000.00", status: "paid" });

      // Audit logs recorded every action and cannot be modified by authenticated users
      const logs = await db.query<{ count: string }>(`SELECT count(*)::text FROM public.audit_logs;`);
      expect(Number(logs.rows[0].count)).toBeGreaterThan(5);

      await expectSqlError(`DELETE FROM public.audit_logs;`);
    });
    await db.exec("COMMIT;");
  });
});
