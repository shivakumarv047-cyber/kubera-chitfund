-- ============================================================================
-- Kubera Chit Funds — Initial Database Schema, Business Logic, Audit & RLS
-- Tagline: "Plan Today... Prosper Tomorrow..."
-- ============================================================================

-- Uses built-in PostgreSQL gen_random_uuid() (native in PG 13+ and Supabase)

-- ----------------------------------------------------------------------------
-- 1. ENUMS & SEQUENCES
-- ----------------------------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE public.user_role AS ENUM ('owner', 'staff', 'member');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.group_status AS ENUM ('active', 'completed', 'archived');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.instalment_status AS ENUM ('pending', 'partial', 'paid');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.payment_method AS ENUM ('cash', 'upi', 'bank', 'cheque', 'other');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.payment_status AS ENUM ('confirmed', 'pending_confirmation', 'rejected', 'voided');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.payout_status AS ENUM ('pending', 'partial', 'paid');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.reminder_language AS ENUM ('en', 'ta');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE SEQUENCE IF NOT EXISTS public.receipt_seq START 1;

-- ----------------------------------------------------------------------------
-- 2. PURE HELPER FUNCTIONS (Dates & Payout Math)
-- ----------------------------------------------------------------------------

-- Computes due date for instalment month_number (1-indexed),
-- clamping due_day (29-31) to the last day of shorter months (e.g., Feb 28/29, Apr 30).
CREATE OR REPLACE FUNCTION public.compute_due_date(
  p_start_date date,
  p_due_day integer,
  p_month_number integer
)
RETURNS date
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_first_of_target date;
  v_last_day integer;
  v_clamped_day integer;
BEGIN
  IF p_month_number < 1 THEN
    RAISE EXCEPTION 'month_number must be >= 1, got %', p_month_number;
  END IF;
  IF p_due_day < 1 OR p_due_day > 31 THEN
    RAISE EXCEPTION 'due_day must be between 1 and 31, got %', p_due_day;
  END IF;

  v_first_of_target := (date_trunc('month', p_start_date)::date + make_interval(months => p_month_number - 1))::date;
  v_last_day := EXTRACT(DAY FROM (v_first_of_target + interval '1 month - 1 day')::date)::integer;
  v_clamped_day := LEAST(p_due_day, v_last_day);

  RETURN make_date(
    EXTRACT(YEAR FROM v_first_of_target)::integer,
    EXTRACT(MONTH FROM v_first_of_target)::integer,
    v_clamped_day
  );
END;
$$;

-- Computes payout for month_number (month 1 = 95,000, rising 1,000/month to 1,14,000 at month 20)
CREATE OR REPLACE FUNCTION public.compute_payout_amount(
  p_base_payout numeric,
  p_increment numeric,
  p_month_number integer
)
RETURNS numeric
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT p_base_payout + (GREATEST(p_month_number, 1) - 1) * p_increment;
$$;

-- ----------------------------------------------------------------------------
-- 3. TABLES
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  full_name text NOT NULL DEFAULT '',
  phone text,
  role public.user_role NOT NULL DEFAULT 'member',
  is_active boolean NOT NULL DEFAULT true,
  preferred_language public.reminder_language NOT NULL DEFAULT 'en',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  chit_amount numeric(12,2) NOT NULL DEFAULT 100000 CHECK (chit_amount > 0),
  duration_months integer NOT NULL DEFAULT 20 CHECK (duration_months BETWEEN 1 AND 120),
  max_members integer NOT NULL DEFAULT 20 CHECK (max_members BETWEEN 1 AND 120),
  base_instalment numeric(12,2) NOT NULL DEFAULT 5000 CHECK (base_instalment > 0),
  post_lift_instalment numeric(12,2) NOT NULL DEFAULT 6000 CHECK (post_lift_instalment >= base_instalment),
  base_payout numeric(12,2) NOT NULL DEFAULT 95000 CHECK (base_payout > 0),
  payout_increment numeric(12,2) NOT NULL DEFAULT 1000 CHECK (payout_increment >= 0),
  start_date date NOT NULL,
  due_day integer NOT NULL CHECK (due_day BETWEEN 1 AND 31),
  status public.group_status NOT NULL DEFAULT 'active',
  notes text,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  auth_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  slot_number integer NOT NULL CHECK (slot_number >= 1),
  name text NOT NULL,
  phone text NOT NULL,
  whatsapp text,
  email text,
  address text,
  nominee_name text,
  nominee_relation text,
  nominee_phone text,
  guarantor_name text,
  guarantor_phone text,
  guarantor_address text,
  notes text,
  preferred_language public.reminder_language NOT NULL DEFAULT 'en',
  is_active boolean NOT NULL DEFAULT true,
  joined_at date NOT NULL DEFAULT CURRENT_DATE,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_members_group_slot UNIQUE (group_id, slot_number),
  CONSTRAINT uq_members_group_auth_user UNIQUE (group_id, auth_user_id)
);

CREATE TABLE IF NOT EXISTS public.instalments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  month_number integer NOT NULL CHECK (month_number >= 1),
  due_date date NOT NULL,
  original_due_amount numeric(12,2) NOT NULL CHECK (original_due_amount > 0),
  due_amount numeric(12,2) NOT NULL CHECK (due_amount > 0),
  paid_amount numeric(12,2) NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  status public.instalment_status NOT NULL DEFAULT 'pending',
  is_post_lift boolean NOT NULL DEFAULT false,
  post_lift_review_needed boolean NOT NULL DEFAULT false,
  post_lift_difference numeric(12,2) NOT NULL DEFAULT 0 CHECK (post_lift_difference >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_instalments_member_month UNIQUE (member_id, month_number)
);

CREATE TABLE IF NOT EXISTS public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  receipt_number text NOT NULL UNIQUE DEFAULT (
    'KCF-' || to_char(CURRENT_DATE, 'YYYY') || '-' || lpad(nextval('public.receipt_seq')::text, 5, '0')
  ),
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  target_instalment_id uuid REFERENCES public.instalments(id) ON DELETE SET NULL,
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  unallocated_amount numeric(12,2) NOT NULL DEFAULT 0 CHECK (unallocated_amount >= 0),
  method public.payment_method NOT NULL,
  reference_number text,
  payment_date date NOT NULL DEFAULT CURRENT_DATE,
  notes text,
  status public.payment_status NOT NULL DEFAULT 'confirmed',
  submitted_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  confirmed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  confirmed_at timestamptz,
  void_reason text,
  voided_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  voided_at timestamptz,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.payment_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid NOT NULL REFERENCES public.payments(id) ON DELETE CASCADE,
  instalment_id uuid NOT NULL REFERENCES public.instalments(id) ON DELETE CASCADE,
  allocated_amount numeric(12,2) NOT NULL CHECK (allocated_amount > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_allocations_payment_instalment UNIQUE (payment_id, instalment_id)
);

CREATE TABLE IF NOT EXISTS public.lifts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  month_number integer NOT NULL CHECK (month_number >= 1),
  lift_date date NOT NULL DEFAULT CURRENT_DATE,
  payout_amount numeric(12,2) NOT NULL CHECK (payout_amount > 0),
  paid_out_amount numeric(12,2) NOT NULL DEFAULT 0 CHECK (paid_out_amount >= 0 AND paid_out_amount <= payout_amount),
  payout_status public.payout_status NOT NULL DEFAULT 'pending',
  payout_method public.payment_method,
  payout_reference text,
  payout_date date,
  notes text,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_lifts_group_month UNIQUE (group_id, month_number),
  CONSTRAINT uq_lifts_member_once UNIQUE (member_id)
);

CREATE TABLE IF NOT EXISTS public.upi_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  singleton boolean NOT NULL UNIQUE DEFAULT true CHECK (singleton = true),
  upi_id text,
  payee_name text NOT NULL DEFAULT 'Kubera Chit Funds',
  qr_storage_path text,
  qr_public_url text,
  instructions_en text DEFAULT 'Scan the QR code with any UPI app, complete the payment, and enter your 12-digit UTR / reference number below. Your payment will count once confirmed by the owner.',
  instructions_ta text DEFAULT 'எந்த UPI செயலியிலும் QR குறியீட்டை ஸ்கேன் செய்து பணம் செலுத்தி, கீழே 12 இலக்க UTR / குறிப்பு எண்ணை உள்ளிடவும். உரிமையாளர் உறுதிப்படுத்திய பிறகே உங்கள் கட்டணம் கணக்கில் சேரும்.',
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Seed singleton UPI settings row
INSERT INTO public.upi_settings (singleton, payee_name)
VALUES (true, 'Kubera Chit Funds')
ON CONFLICT (singleton) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  instalment_id uuid REFERENCES public.instalments(id) ON DELETE SET NULL,
  category text NOT NULL CHECK (category IN ('overdue', 'due_today', 'upcoming_3', 'upcoming_7', 'custom')),
  language public.reminder_language NOT NULL DEFAULT 'en',
  message text NOT NULL,
  whatsapp_number text,
  channel text NOT NULL DEFAULT 'whatsapp',
  sent_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  sent_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  table_name text NOT NULL,
  record_id uuid,
  action text NOT NULL,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role text,
  summary text,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 4. INDEXES
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_members_group_id ON public.members(group_id);
CREATE INDEX IF NOT EXISTS idx_members_auth_user_id ON public.members(auth_user_id);
CREATE INDEX IF NOT EXISTS idx_members_phone ON public.members(phone);
CREATE INDEX IF NOT EXISTS idx_instalments_group_due ON public.instalments(group_id, due_date);
CREATE INDEX IF NOT EXISTS idx_instalments_member_month ON public.instalments(member_id, month_number);
CREATE INDEX IF NOT EXISTS idx_instalments_status_due ON public.instalments(status, due_date);
CREATE INDEX IF NOT EXISTS idx_payments_member_date ON public.payments(member_id, payment_date DESC);
CREATE INDEX IF NOT EXISTS idx_payments_group_status ON public.payments(group_id, status);
CREATE INDEX IF NOT EXISTS idx_payments_receipt ON public.payments(receipt_number);
CREATE INDEX IF NOT EXISTS idx_allocations_payment ON public.payment_allocations(payment_id);
CREATE INDEX IF NOT EXISTS idx_allocations_instalment ON public.payment_allocations(instalment_id);
CREATE INDEX IF NOT EXISTS idx_lifts_group_month ON public.lifts(group_id, month_number);
CREATE INDEX IF NOT EXISTS idx_reminders_member_sent ON public.reminders(member_id, sent_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_table_record ON public.audit_logs(table_name, record_id);

-- ----------------------------------------------------------------------------
-- 5. SECURITY / ROLE HELPER FUNCTIONS
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.role
  FROM public.profiles p
  WHERE p.id = auth.uid() AND p.is_active = true
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_owner()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_user_role() = 'owner'::public.user_role, false);
$$;

CREATE OR REPLACE FUNCTION public.is_staff_or_owner()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_user_role() IN ('owner'::public.user_role, 'staff'::public.user_role), false);
$$;

CREATE OR REPLACE FUNCTION public.is_own_member(p_member_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.members m
    WHERE m.id = p_member_id AND m.auth_user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_member_of_group(p_group_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.members m
    WHERE m.group_id = p_group_id AND m.auth_user_id = auth.uid()
  );
$$;

-- ----------------------------------------------------------------------------
-- 6. TRIGGERS (Timestamps, Auth Profile, Role Guard, Instalments, Audit)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['profiles', 'groups', 'members', 'instalments', 'payments', 'lifts', 'upi_settings']
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', t, t);
    EXECUTE format('CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();', t, t);
  END LOOP;
END $$;

-- Automatically create profile row on auth.users signup (ALWAYS defaults to 'member' for safety)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(COALESCE(NEW.email, ''), '@', 1)),
    'member'::public.user_role
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Prevent non-owners from escalating their own role or changing active flag
CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Allow superuser/service_role (when auth.uid() is NULL)
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF NOT public.is_owner() THEN
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'Only the owner can change user roles.';
    END IF;
    IF NEW.is_active IS DISTINCT FROM OLD.is_active THEN
      RAISE EXCEPTION 'Only the owner can change account active status.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_role_guard ON public.profiles;
CREATE TRIGGER trg_profiles_role_guard
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_profile_privilege_escalation();

-- Enforce slot_number <= group.max_members
CREATE OR REPLACE FUNCTION public.validate_member_slot()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_max integer;
BEGIN
  SELECT max_members INTO v_max FROM public.groups WHERE id = NEW.group_id;
  IF v_max IS NULL THEN
    RAISE EXCEPTION 'Group not found.';
  END IF;
  IF NEW.slot_number < 1 OR NEW.slot_number > v_max THEN
    RAISE EXCEPTION 'Slot number must be between 1 and %.', v_max;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_members_validate_slot ON public.members;
CREATE TRIGGER trg_members_validate_slot
  BEFORE INSERT OR UPDATE OF slot_number, group_id ON public.members
  FOR EACH ROW EXECUTE FUNCTION public.validate_member_slot();

-- Auto-create all 20 instalments on member enrolment
CREATE OR REPLACE FUNCTION public.auto_create_member_instalments()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_group public.groups%ROWTYPE;
  v_month integer;
  v_due_date date;
BEGIN
  SELECT * INTO v_group FROM public.groups WHERE id = NEW.group_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Group % not found.', NEW.group_id;
  END IF;

  FOR v_month IN 1..v_group.duration_months LOOP
    v_due_date := public.compute_due_date(v_group.start_date, v_group.due_day, v_month);
    INSERT INTO public.instalments (
      group_id,
      member_id,
      month_number,
      due_date,
      original_due_amount,
      due_amount,
      paid_amount,
      status
    )
    VALUES (
      NEW.group_id,
      NEW.id,
      v_month,
      v_due_date,
      v_group.base_instalment,
      v_group.base_instalment,
      0,
      'pending'
    )
    ON CONFLICT (member_id, month_number) DO NOTHING;
  END LOOP;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_members_auto_instalments ON public.members;
CREATE TRIGGER trg_members_auto_instalments
  AFTER INSERT ON public.members
  FOR EACH ROW EXECUTE FUNCTION public.auto_create_member_instalments();

-- Generic immutable audit log trigger
CREATE OR REPLACE FUNCTION public.write_audit_log()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id uuid;
  v_actor_role text;
  v_record_id uuid;
  v_old jsonb;
  v_new jsonb;
  v_summary text;
BEGIN
  v_actor_id := auth.uid();
  IF v_actor_id IS NOT NULL THEN
    SELECT role::text INTO v_actor_role FROM public.profiles WHERE id = v_actor_id;
  ELSE
    v_actor_role := 'system';
  END IF;

  IF TG_OP = 'INSERT' THEN
    v_new := to_jsonb(NEW);
    v_record_id := (v_new->>'id')::uuid;
    v_summary := format('Created %s record', TG_TABLE_NAME);
  ELSIF TG_OP = 'UPDATE' THEN
    v_old := to_jsonb(OLD);
    v_new := to_jsonb(NEW);
    v_record_id := (v_new->>'id')::uuid;
    v_summary := format('Updated %s record', TG_TABLE_NAME);
  ELSIF TG_OP = 'DELETE' THEN
    v_old := to_jsonb(OLD);
    v_record_id := (v_old->>'id')::uuid;
    v_summary := format('Deleted %s record', TG_TABLE_NAME);
  END IF;

  INSERT INTO public.audit_logs (table_name, record_id, action, actor_id, actor_role, summary, old_data, new_data)
  VALUES (TG_TABLE_NAME, v_record_id, TG_OP, v_actor_id, v_actor_role, v_summary, v_old, v_new);

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['groups', 'members', 'payments', 'lifts', 'upi_settings', 'reminders']
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_audit ON public.%I;', t, t);
    EXECUTE format('CREATE TRIGGER trg_%I_audit AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.write_audit_log();', t, t);
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 7. BALANCE RECALCULATION, PAYMENT ALLOCATION & LIFT RPC FUNCTIONS
-- ----------------------------------------------------------------------------

-- Recomputes every instalment's paid_amount and status for a member from confirmed allocations only.
CREATE OR REPLACE FUNCTION public.recalculate_member_instalments(p_member_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.instalments i
  SET
    paid_amount = COALESCE(alloc.total_paid, 0),
    status = CASE
      WHEN COALESCE(alloc.total_paid, 0) >= i.due_amount THEN 'paid'::public.instalment_status
      WHEN COALESCE(alloc.total_paid, 0) > 0 THEN 'partial'::public.instalment_status
      ELSE 'pending'::public.instalment_status
    END,
    updated_at = now()
  FROM (
    SELECT
      inst.id AS instalment_id,
      COALESCE(SUM(pa.allocated_amount) FILTER (WHERE p.status = 'confirmed'), 0) AS total_paid
    FROM public.instalments inst
    LEFT JOIN public.payment_allocations pa ON pa.instalment_id = inst.id
    LEFT JOIN public.payments p ON p.id = pa.payment_id
    WHERE inst.member_id = p_member_id
    GROUP BY inst.id
  ) alloc
  WHERE i.id = alloc.instalment_id;
END;
$$;

-- Reallocates ALL confirmed payments for a member cleanly in chronological order.
-- Guarantees partial, advance, edited, confirmed, and voided payments always keep exact balances.
CREATE OR REPLACE FUNCTION public.reallocate_member_payments(p_member_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pay RECORD;
  v_inst RECORD;
  v_remaining numeric(12,2);
  v_need numeric(12,2);
  v_take numeric(12,2);
  v_already numeric(12,2);
BEGIN
  -- Clear existing allocations for this member's payments
  DELETE FROM public.payment_allocations pa
  USING public.payments p
  WHERE pa.payment_id = p.id AND p.member_id = p_member_id;

  -- Reset unallocated_amount for non-confirmed payments
  UPDATE public.payments
  SET unallocated_amount = 0
  WHERE member_id = p_member_id AND status <> 'confirmed';

  -- Reset instalment paid_amount transiently inside transaction before re-accumulating
  UPDATE public.instalments
  SET paid_amount = 0, status = 'pending'
  WHERE member_id = p_member_id;

  -- Replay confirmed payments chronologically (targeted instalment first, then FIFO)
  FOR v_pay IN
    SELECT id, amount, target_instalment_id
    FROM public.payments
    WHERE member_id = p_member_id AND status = 'confirmed'
    ORDER BY payment_date ASC, created_at ASC, id ASC
  LOOP
    v_remaining := v_pay.amount;

    -- 1. If a specific target instalment was requested, fill its balance first
    IF v_pay.target_instalment_id IS NOT NULL AND v_remaining > 0 THEN
      SELECT id, due_amount, paid_amount INTO v_inst
      FROM public.instalments
      WHERE id = v_pay.target_instalment_id AND member_id = p_member_id;

      IF FOUND THEN
        v_already := v_inst.paid_amount;
        v_need := GREATEST(v_inst.due_amount - v_already, 0);
        IF v_need > 0 THEN
          v_take := LEAST(v_remaining, v_need);
          INSERT INTO public.payment_allocations (payment_id, instalment_id, allocated_amount)
          VALUES (v_pay.id, v_inst.id, v_take)
          ON CONFLICT (payment_id, instalment_id)
          DO UPDATE SET allocated_amount = public.payment_allocations.allocated_amount + EXCLUDED.allocated_amount;

          UPDATE public.instalments
          SET paid_amount = paid_amount + v_take
          WHERE id = v_inst.id;

          v_remaining := v_remaining - v_take;
        END IF;
      END IF;
    END IF;

    -- 2. Cascade any remaining amount FIFO across unpaid/partial instalments (month 1 -> 20)
    IF v_remaining > 0 THEN
      FOR v_inst IN
        SELECT id, due_amount, paid_amount
        FROM public.instalments
        WHERE member_id = p_member_id
          AND (due_amount - paid_amount) > 0
        ORDER BY month_number ASC
      LOOP
        EXIT WHEN v_remaining <= 0;
        v_need := GREATEST(v_inst.due_amount - v_inst.paid_amount, 0);
        IF v_need > 0 THEN
          v_take := LEAST(v_remaining, v_need);
          INSERT INTO public.payment_allocations (payment_id, instalment_id, allocated_amount)
          VALUES (v_pay.id, v_inst.id, v_take)
          ON CONFLICT (payment_id, instalment_id)
          DO UPDATE SET allocated_amount = public.payment_allocations.allocated_amount + EXCLUDED.allocated_amount;

          UPDATE public.instalments
          SET paid_amount = paid_amount + v_take
          WHERE id = v_inst.id;

          v_remaining := v_remaining - v_take;
        END IF;
      END LOOP;
    END IF;

    -- 3. Any overflow beyond all 20 instalments is tracked as unallocated credit
    UPDATE public.payments
    SET unallocated_amount = v_remaining
    WHERE id = v_pay.id;
  END LOOP;

  -- Final authoritative status recalculation from confirmed allocations
  PERFORM public.recalculate_member_instalments(p_member_id);
END;
$$;

-- Record a payment (Owner/Staff -> confirmed immediately; Member -> pending_confirmation UPI submission only)
CREATE OR REPLACE FUNCTION public.record_payment(
  p_member_id uuid,
  p_amount numeric,
  p_method public.payment_method,
  p_payment_date date DEFAULT CURRENT_DATE,
  p_reference_number text DEFAULT NULL,
  p_notes text DEFAULT NULL,
  p_target_instalment_id uuid DEFAULT NULL
)
RETURNS public.payments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_member public.members%ROWTYPE;
  v_status public.payment_status;
  v_payment public.payments%ROWTYPE;
  v_is_staff boolean;
BEGIN
  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'Payment amount must be greater than zero.';
  END IF;

  SELECT * INTO v_member FROM public.members WHERE id = p_member_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Member not found.';
  END IF;

  IF p_target_instalment_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.instalments
      WHERE id = p_target_instalment_id AND member_id = p_member_id
    ) THEN
      RAISE EXCEPTION 'Target instalment does not belong to this member.';
    END IF;
  END IF;

  v_is_staff := public.is_staff_or_owner() OR (auth.uid() IS NULL);

  IF v_is_staff THEN
    v_status := 'confirmed'::public.payment_status;
  ELSIF public.is_own_member(p_member_id) THEN
    IF p_method <> 'upi'::public.payment_method THEN
      RAISE EXCEPTION 'Members can only submit UPI payments for owner confirmation.';
    END IF;
    v_status := 'pending_confirmation'::public.payment_status;
  ELSE
    RAISE EXCEPTION 'Not authorized to record payment for this member.';
  END IF;

  INSERT INTO public.payments (
    group_id,
    member_id,
    target_instalment_id,
    amount,
    method,
    reference_number,
    payment_date,
    notes,
    status,
    submitted_by,
    confirmed_by,
    confirmed_at,
    created_by
  )
  VALUES (
    v_member.group_id,
    v_member.id,
    p_target_instalment_id,
    p_amount,
    p_method,
    NULLIF(TRIM(p_reference_number), ''),
    COALESCE(p_payment_date, CURRENT_DATE),
    NULLIF(TRIM(p_notes), ''),
    v_status,
    auth.uid(),
    CASE WHEN v_status = 'confirmed' THEN auth.uid() ELSE NULL END,
    CASE WHEN v_status = 'confirmed' THEN now() ELSE NULL END,
    auth.uid()
  )
  RETURNING * INTO v_payment;

  IF v_status = 'confirmed' THEN
    PERFORM public.reallocate_member_payments(v_member.id);
    SELECT * INTO v_payment FROM public.payments WHERE id = v_payment.id;
  END IF;

  RETURN v_payment;
END;
$$;

-- Owner confirms a member's pending UPI payment
CREATE OR REPLACE FUNCTION public.confirm_payment(p_payment_id uuid)
RETURNS public.payments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_payment public.payments%ROWTYPE;
BEGIN
  IF NOT (public.is_owner() OR auth.uid() IS NULL) THEN
    RAISE EXCEPTION 'Only the owner can confirm pending UPI payments.';
  END IF;

  SELECT * INTO v_payment FROM public.payments WHERE id = p_payment_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment not found.';
  END IF;

  IF v_payment.status <> 'pending_confirmation' THEN
    RAISE EXCEPTION 'Only pending payments can be confirmed (current status: %).', v_payment.status;
  END IF;

  UPDATE public.payments
  SET
    status = 'confirmed'::public.payment_status,
    confirmed_by = auth.uid(),
    confirmed_at = now()
  WHERE id = p_payment_id;

  PERFORM public.reallocate_member_payments(v_payment.member_id);

  INSERT INTO public.audit_logs (table_name, record_id, action, actor_id, actor_role, summary)
  VALUES ('payments', p_payment_id, 'CONFIRM_PAYMENT', auth.uid(), COALESCE(public.current_user_role()::text, 'system'),
          format('Confirmed UPI payment %s of ₹%s', v_payment.receipt_number, v_payment.amount));

  SELECT * INTO v_payment FROM public.payments WHERE id = p_payment_id;
  RETURN v_payment;
END;
$$;

-- Owner rejects a pending UPI payment
CREATE OR REPLACE FUNCTION public.reject_payment(p_payment_id uuid, p_reason text DEFAULT NULL)
RETURNS public.payments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_payment public.payments%ROWTYPE;
BEGIN
  IF NOT (public.is_owner() OR auth.uid() IS NULL) THEN
    RAISE EXCEPTION 'Only the owner can reject pending UPI payments.';
  END IF;

  SELECT * INTO v_payment FROM public.payments WHERE id = p_payment_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment not found.';
  END IF;

  IF v_payment.status <> 'pending_confirmation' THEN
    RAISE EXCEPTION 'Only pending payments can be rejected.';
  END IF;

  UPDATE public.payments
  SET
    status = 'rejected'::public.payment_status,
    void_reason = NULLIF(TRIM(p_reason), ''),
    voided_by = auth.uid(),
    voided_at = now()
  WHERE id = p_payment_id;

  INSERT INTO public.audit_logs (table_name, record_id, action, actor_id, actor_role, summary)
  VALUES ('payments', p_payment_id, 'REJECT_PAYMENT', auth.uid(), COALESCE(public.current_user_role()::text, 'system'),
          format('Rejected UPI payment %s', v_payment.receipt_number));

  SELECT * INTO v_payment FROM public.payments WHERE id = p_payment_id;
  RETURN v_payment;
END;
$$;

-- Edit an existing payment (Owner or Staff; staff cannot edit pending_confirmation into confirmed)
CREATE OR REPLACE FUNCTION public.update_payment(
  p_payment_id uuid,
  p_amount numeric,
  p_method public.payment_method,
  p_payment_date date,
  p_reference_number text DEFAULT NULL,
  p_notes text DEFAULT NULL,
  p_target_instalment_id uuid DEFAULT NULL
)
RETURNS public.payments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_payment public.payments%ROWTYPE;
BEGIN
  IF NOT (public.is_staff_or_owner() OR auth.uid() IS NULL) THEN
    RAISE EXCEPTION 'Not authorized to edit payments.';
  END IF;

  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'Payment amount must be greater than zero.';
  END IF;

  SELECT * INTO v_payment FROM public.payments WHERE id = p_payment_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment not found.';
  END IF;

  IF v_payment.status = 'voided' THEN
    RAISE EXCEPTION 'Cannot edit a voided payment.';
  END IF;

  UPDATE public.payments
  SET
    amount = p_amount,
    method = p_method,
    payment_date = p_payment_date,
    reference_number = NULLIF(TRIM(p_reference_number), ''),
    notes = NULLIF(TRIM(p_notes), ''),
    target_instalment_id = p_target_instalment_id
  WHERE id = p_payment_id;

  PERFORM public.reallocate_member_payments(v_payment.member_id);

  SELECT * INTO v_payment FROM public.payments WHERE id = p_payment_id;
  RETURN v_payment;
END;
$$;

-- Undo / Void a payment (soft-void keeps full audit history, recalculates balances)
CREATE OR REPLACE FUNCTION public.void_payment(
  p_payment_id uuid,
  p_reason text DEFAULT 'Undone by user'
)
RETURNS public.payments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_payment public.payments%ROWTYPE;
BEGIN
  IF NOT (public.is_staff_or_owner() OR auth.uid() IS NULL) THEN
    RAISE EXCEPTION 'Not authorized to undo payments.';
  END IF;

  SELECT * INTO v_payment FROM public.payments WHERE id = p_payment_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment not found.';
  END IF;

  IF v_payment.status = 'voided' THEN
    RETURN v_payment;
  END IF;

  IF v_payment.status = 'pending_confirmation' AND NOT (public.is_owner() OR auth.uid() IS NULL) THEN
    RAISE EXCEPTION 'Only the owner can void a pending member UPI submission.';
  END IF;

  UPDATE public.payments
  SET
    status = 'voided'::public.payment_status,
    void_reason = NULLIF(TRIM(p_reason), ''),
    voided_by = auth.uid(),
    voided_at = now(),
    unallocated_amount = 0
  WHERE id = p_payment_id;

  PERFORM public.reallocate_member_payments(v_payment.member_id);

  INSERT INTO public.audit_logs (table_name, record_id, action, actor_id, actor_role, summary)
  VALUES ('payments', p_payment_id, 'VOID_PAYMENT', auth.uid(), COALESCE(public.current_user_role()::text, 'system'),
          format('Voided payment %s (₹%s): %s', v_payment.receipt_number, v_payment.amount, COALESCE(p_reason, 'No reason')));

  SELECT * INTO v_payment FROM public.payments WHERE id = p_payment_id;
  RETURN v_payment;
END;
$$;

-- Record a lift (Owner only).
-- Updates unpaid/partial instalments after month_number from ₹5,000 -> ₹6,000.
-- NEVER silently mutates already-paid instalments: flags them with post_lift_review_needed = true!
CREATE OR REPLACE FUNCTION public.record_lift(
  p_group_id uuid,
  p_member_id uuid,
  p_month_number integer,
  p_lift_date date DEFAULT CURRENT_DATE,
  p_paid_out_amount numeric DEFAULT 0,
  p_payout_method public.payment_method DEFAULT NULL,
  p_payout_reference text DEFAULT NULL,
  p_payout_date date DEFAULT NULL,
  p_notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_group public.groups%ROWTYPE;
  v_member public.members%ROWTYPE;
  v_payout_amount numeric(12,2);
  v_paid_out numeric(12,2);
  v_payout_status public.payout_status;
  v_lift public.lifts%ROWTYPE;
  v_updated_count integer := 0;
  v_flagged_count integer := 0;
BEGIN
  IF NOT (public.is_owner() OR auth.uid() IS NULL) THEN
    RAISE EXCEPTION 'Only the owner can record a lift.';
  END IF;

  SELECT * INTO v_group FROM public.groups WHERE id = p_group_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Group not found.';
  END IF;

  SELECT * INTO v_member FROM public.members WHERE id = p_member_id AND group_id = p_group_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Member does not belong to this group.';
  END IF;

  IF p_month_number < 1 OR p_month_number > v_group.duration_months THEN
    RAISE EXCEPTION 'Lift month must be between 1 and %.', v_group.duration_months;
  END IF;

  v_payout_amount := public.compute_payout_amount(v_group.base_payout, v_group.payout_increment, p_month_number);
  v_paid_out := COALESCE(p_paid_out_amount, 0);

  IF v_paid_out < 0 OR v_paid_out > v_payout_amount THEN
    RAISE EXCEPTION 'Paid out amount must be between 0 and %.', v_payout_amount;
  END IF;

  v_payout_status := CASE
    WHEN v_paid_out >= v_payout_amount THEN 'paid'::public.payout_status
    WHEN v_paid_out > 0 THEN 'partial'::public.payout_status
    ELSE 'pending'::public.payout_status
  END;

  INSERT INTO public.lifts (
    group_id, member_id, month_number, lift_date,
    payout_amount, paid_out_amount, payout_status,
    payout_method, payout_reference, payout_date, notes, created_by
  )
  VALUES (
    p_group_id, p_member_id, p_month_number, COALESCE(p_lift_date, CURRENT_DATE),
    v_payout_amount, v_paid_out, v_payout_status,
    p_payout_method, NULLIF(TRIM(p_payout_reference), ''), p_payout_date, NULLIF(TRIM(p_notes), ''), auth.uid()
  )
  RETURNING * INTO v_lift;

  -- Flag ALREADY PAID post-lift instalments without silently altering their due_amount or status
  UPDATE public.instalments
  SET
    is_post_lift = true,
    post_lift_review_needed = true,
    post_lift_difference = v_group.post_lift_instalment - due_amount,
    updated_at = now()
  WHERE member_id = p_member_id
    AND month_number > p_month_number
    AND status = 'paid'
    AND due_amount < v_group.post_lift_instalment;
  GET DIAGNOSTICS v_flagged_count = ROW_COUNT;

  -- Update UNPAID and PARTIAL post-lift instalments from base (₹5,000) to post-lift (₹6,000)
  UPDATE public.instalments
  SET
    due_amount = v_group.post_lift_instalment,
    is_post_lift = true,
    post_lift_review_needed = false,
    post_lift_difference = 0,
    updated_at = now()
  WHERE member_id = p_member_id
    AND month_number > p_month_number
    AND status <> 'paid'
    AND due_amount < v_group.post_lift_instalment;
  GET DIAGNOSTICS v_updated_count = ROW_COUNT;

  -- Reallocate/recalculate member balances cleanly
  PERFORM public.reallocate_member_payments(p_member_id);

  INSERT INTO public.audit_logs (table_name, record_id, action, actor_id, actor_role, summary, new_data)
  VALUES (
    'lifts', v_lift.id, 'RECORD_LIFT', auth.uid(), COALESCE(public.current_user_role()::text, 'system'),
    format('Lift month %s recorded for %s (payout ₹%s). Updated %s instalments, flagged %s already-paid instalments for review.',
           p_month_number, v_member.name, v_payout_amount, v_updated_count, v_flagged_count),
    jsonb_build_object(
      'month_number', p_month_number,
      'payout_amount', v_payout_amount,
      'updated_instalments', v_updated_count,
      'flagged_paid_instalments', v_flagged_count
    )
  );

  RETURN jsonb_build_object(
    'lift', to_jsonb(v_lift),
    'updated_instalments', v_updated_count,
    'flagged_paid_instalments', v_flagged_count
  );
END;
$$;

-- Owner explicitly applies post-lift adjustment to a previously paid instalment
CREATE OR REPLACE FUNCTION public.apply_post_lift_adjustment(p_instalment_id uuid)
RETURNS public.instalments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_inst public.instalments%ROWTYPE;
  v_group public.groups%ROWTYPE;
BEGIN
  IF NOT (public.is_owner() OR auth.uid() IS NULL) THEN
    RAISE EXCEPTION 'Only the owner can apply post-lift adjustments.';
  END IF;

  SELECT * INTO v_inst FROM public.instalments WHERE id = p_instalment_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Instalment not found.';
  END IF;

  SELECT * INTO v_group FROM public.groups WHERE id = v_inst.group_id;

  UPDATE public.instalments
  SET
    due_amount = v_group.post_lift_instalment,
    post_lift_review_needed = false,
    post_lift_difference = 0,
    updated_at = now()
  WHERE id = p_instalment_id;

  PERFORM public.recalculate_member_instalments(v_inst.member_id);

  INSERT INTO public.audit_logs (table_name, record_id, action, actor_id, actor_role, summary)
  VALUES ('instalments', p_instalment_id, 'APPLY_ADJUSTMENT', auth.uid(), COALESCE(public.current_user_role()::text, 'system'),
          format('Applied post-lift ₹%s adjustment to month %s instalment', v_group.post_lift_instalment, v_inst.month_number));

  SELECT * INTO v_inst FROM public.instalments WHERE id = p_instalment_id;
  RETURN v_inst;
END;
$$;

-- Owner reverses a lift safely
CREATE OR REPLACE FUNCTION public.reverse_lift(p_lift_id uuid, p_reason text DEFAULT 'Reversed by owner')
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_lift public.lifts%ROWTYPE;
  v_group public.groups%ROWTYPE;
BEGIN
  IF NOT (public.is_owner() OR auth.uid() IS NULL) THEN
    RAISE EXCEPTION 'Only the owner can reverse a lift.';
  END IF;

  SELECT * INTO v_lift FROM public.lifts WHERE id = p_lift_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Lift not found.';
  END IF;

  SELECT * INTO v_group FROM public.groups WHERE id = v_lift.group_id;

  DELETE FROM public.lifts WHERE id = p_lift_id;

  UPDATE public.instalments
  SET
    due_amount = original_due_amount,
    is_post_lift = false,
    post_lift_review_needed = false,
    post_lift_difference = 0,
    updated_at = now()
  WHERE member_id = v_lift.member_id
    AND month_number > v_lift.month_number;

  PERFORM public.reallocate_member_payments(v_lift.member_id);

  INSERT INTO public.audit_logs (table_name, record_id, action, actor_id, actor_role, summary)
  VALUES ('lifts', p_lift_id, 'REVERSE_LIFT', auth.uid(), COALESCE(public.current_user_role()::text, 'system'),
          format('Reversed lift for month %s: %s', v_lift.month_number, COALESCE(p_reason, '')));

  RETURN jsonb_build_object('reversed', true, 'member_id', v_lift.member_id, 'month_number', v_lift.month_number);
END;
$$;

-- ----------------------------------------------------------------------------
-- 8. ROW LEVEL SECURITY (RLS) POLICIES
-- ----------------------------------------------------------------------------

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.instalments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.upi_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- PROFILES
DROP POLICY IF EXISTS profiles_select ON public.profiles;
CREATE POLICY profiles_select ON public.profiles FOR SELECT
  TO authenticated
  USING (id = auth.uid() OR public.is_owner() OR public.is_staff_or_owner());

DROP POLICY IF EXISTS profiles_update_self_or_owner ON public.profiles;
CREATE POLICY profiles_update_self_or_owner ON public.profiles FOR UPDATE
  TO authenticated
  USING (id = auth.uid() OR public.is_owner())
  WITH CHECK (id = auth.uid() OR public.is_owner());

DROP POLICY IF EXISTS profiles_delete_owner ON public.profiles;
CREATE POLICY profiles_delete_owner ON public.profiles FOR DELETE
  TO authenticated
  USING (public.is_owner());

-- GROUPS: Owner full CRUD; Staff SELECT/INSERT/UPDATE (NO DELETE); Member SELECT own groups
DROP POLICY IF EXISTS groups_select ON public.groups;
CREATE POLICY groups_select ON public.groups FOR SELECT
  TO authenticated
  USING (public.is_staff_or_owner() OR public.is_member_of_group(id));

DROP POLICY IF EXISTS groups_insert ON public.groups;
CREATE POLICY groups_insert ON public.groups FOR INSERT
  TO authenticated
  WITH CHECK (public.is_staff_or_owner());

DROP POLICY IF EXISTS groups_update ON public.groups;
CREATE POLICY groups_update ON public.groups FOR UPDATE
  TO authenticated
  USING (public.is_staff_or_owner())
  WITH CHECK (public.is_staff_or_owner());

DROP POLICY IF EXISTS groups_delete ON public.groups;
CREATE POLICY groups_delete ON public.groups FOR DELETE
  TO authenticated
  USING (public.is_owner());

-- MEMBERS: Owner full CRUD; Staff SELECT/INSERT/UPDATE (NO DELETE); Member SELECT strictly own row
DROP POLICY IF EXISTS members_select ON public.members;
CREATE POLICY members_select ON public.members FOR SELECT
  TO authenticated
  USING (public.is_staff_or_owner() OR auth_user_id = auth.uid());

DROP POLICY IF EXISTS members_insert ON public.members;
CREATE POLICY members_insert ON public.members FOR INSERT
  TO authenticated
  WITH CHECK (public.is_staff_or_owner());

DROP POLICY IF EXISTS members_update ON public.members;
CREATE POLICY members_update ON public.members FOR UPDATE
  TO authenticated
  USING (public.is_staff_or_owner())
  WITH CHECK (public.is_staff_or_owner());

DROP POLICY IF EXISTS members_delete ON public.members;
CREATE POLICY members_delete ON public.members FOR DELETE
  TO authenticated
  USING (public.is_owner());

-- INSTALMENTS: Owner full CRUD; Staff SELECT/INSERT/UPDATE (NO DELETE); Member SELECT strictly own
DROP POLICY IF EXISTS instalments_select ON public.instalments;
CREATE POLICY instalments_select ON public.instalments FOR SELECT
  TO authenticated
  USING (public.is_staff_or_owner() OR public.is_own_member(member_id));

DROP POLICY IF EXISTS instalments_insert ON public.instalments;
CREATE POLICY instalments_insert ON public.instalments FOR INSERT
  TO authenticated
  WITH CHECK (public.is_staff_or_owner());

DROP POLICY IF EXISTS instalments_update ON public.instalments;
CREATE POLICY instalments_update ON public.instalments FOR UPDATE
  TO authenticated
  USING (public.is_staff_or_owner())
  WITH CHECK (public.is_staff_or_owner());

DROP POLICY IF EXISTS instalments_delete ON public.instalments;
CREATE POLICY instalments_delete ON public.instalments FOR DELETE
  TO authenticated
  USING (public.is_owner());

-- PAYMENTS: Owner full CRUD; Staff SELECT/INSERT/UPDATE (NO DELETE, cannot confirm pending UPI);
-- Member SELECT strictly own; Member INSERT strictly own pending_confirmation UPI only.
DROP POLICY IF EXISTS payments_select ON public.payments;
CREATE POLICY payments_select ON public.payments FOR SELECT
  TO authenticated
  USING (public.is_staff_or_owner() OR public.is_own_member(member_id));

DROP POLICY IF EXISTS payments_insert ON public.payments;
CREATE POLICY payments_insert ON public.payments FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_staff_or_owner()
    OR (
      public.is_own_member(member_id)
      AND method = 'upi'::public.payment_method
      AND status = 'pending_confirmation'::public.payment_status
      AND confirmed_by IS NULL
    )
  );

DROP POLICY IF EXISTS payments_update ON public.payments;
CREATE POLICY payments_update ON public.payments FOR UPDATE
  TO authenticated
  USING (public.is_owner() OR (public.is_staff_or_owner() AND status <> 'pending_confirmation'))
  WITH CHECK (public.is_owner() OR (public.is_staff_or_owner() AND status IN ('confirmed', 'voided')));

DROP POLICY IF EXISTS payments_delete ON public.payments;
CREATE POLICY payments_delete ON public.payments FOR DELETE
  TO authenticated
  USING (public.is_owner());

-- PAYMENT_ALLOCATIONS
DROP POLICY IF EXISTS allocations_select ON public.payment_allocations;
CREATE POLICY allocations_select ON public.payment_allocations FOR SELECT
  TO authenticated
  USING (
    public.is_staff_or_owner()
    OR EXISTS (
      SELECT 1 FROM public.payments p
      WHERE p.id = payment_id AND public.is_own_member(p.member_id)
    )
  );

DROP POLICY IF EXISTS allocations_manage ON public.payment_allocations;
CREATE POLICY allocations_manage ON public.payment_allocations FOR ALL
  TO authenticated
  USING (public.is_owner())
  WITH CHECK (public.is_owner());

-- LIFTS: Owner full CRUD; Staff SELECT only (NO DELETE); Member SELECT strictly own lift
DROP POLICY IF EXISTS lifts_select ON public.lifts;
CREATE POLICY lifts_select ON public.lifts FOR SELECT
  TO authenticated
  USING (public.is_staff_or_owner() OR public.is_own_member(member_id));

DROP POLICY IF EXISTS lifts_insert ON public.lifts;
CREATE POLICY lifts_insert ON public.lifts FOR INSERT
  TO authenticated
  WITH CHECK (public.is_owner());

DROP POLICY IF EXISTS lifts_update ON public.lifts;
CREATE POLICY lifts_update ON public.lifts FOR UPDATE
  TO authenticated
  USING (public.is_owner())
  WITH CHECK (public.is_owner());

DROP POLICY IF EXISTS lifts_delete ON public.lifts;
CREATE POLICY lifts_delete ON public.lifts FOR DELETE
  TO authenticated
  USING (public.is_owner());

-- UPI SETTINGS: All authenticated users can read (so members see QR); Owner only manages
DROP POLICY IF EXISTS upi_settings_select ON public.upi_settings;
CREATE POLICY upi_settings_select ON public.upi_settings FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS upi_settings_manage ON public.upi_settings;
CREATE POLICY upi_settings_manage ON public.upi_settings FOR ALL
  TO authenticated
  USING (public.is_owner())
  WITH CHECK (public.is_owner());

-- REMINDERS: Owner full CRUD; Staff SELECT/INSERT (NO DELETE); Member SELECT strictly own
DROP POLICY IF EXISTS reminders_select ON public.reminders;
CREATE POLICY reminders_select ON public.reminders FOR SELECT
  TO authenticated
  USING (public.is_staff_or_owner() OR public.is_own_member(member_id));

DROP POLICY IF EXISTS reminders_insert ON public.reminders;
CREATE POLICY reminders_insert ON public.reminders FOR INSERT
  TO authenticated
  WITH CHECK (public.is_staff_or_owner());

DROP POLICY IF EXISTS reminders_delete ON public.reminders;
CREATE POLICY reminders_delete ON public.reminders FOR DELETE
  TO authenticated
  USING (public.is_owner());

-- AUDIT LOGS: Immutable! Owner & Staff cannot UPDATE or DELETE. Owner SELECT all; Staff SELECT own actor rows.
DROP POLICY IF EXISTS audit_logs_select ON public.audit_logs;
CREATE POLICY audit_logs_select ON public.audit_logs FOR SELECT
  TO authenticated
  USING (public.is_owner() OR (public.is_staff_or_owner() AND actor_id = auth.uid()));

-- ----------------------------------------------------------------------------
-- 9. SUPABASE STORAGE BUCKET (upi-qr) — safe if storage schema exists
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'storage' AND table_name = 'buckets'
  ) THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES (
      'upi-qr',
      'upi-qr',
      true,
      5242880,
      ARRAY['image/png', 'image/jpeg', 'image/webp']
    )
    ON CONFLICT (id) DO NOTHING;

    DROP POLICY IF EXISTS "Authenticated read upi-qr" ON storage.objects;
    CREATE POLICY "Authenticated read upi-qr"
      ON storage.objects FOR SELECT
      TO authenticated
      USING (bucket_id = 'upi-qr');

    DROP POLICY IF EXISTS "Owner upload upi-qr" ON storage.objects;
    CREATE POLICY "Owner upload upi-qr"
      ON storage.objects FOR INSERT
      TO authenticated
      WITH CHECK (bucket_id = 'upi-qr' AND public.is_owner());

    DROP POLICY IF EXISTS "Owner update upi-qr" ON storage.objects;
    CREATE POLICY "Owner update upi-qr"
      ON storage.objects FOR UPDATE
      TO authenticated
      USING (bucket_id = 'upi-qr' AND public.is_owner());

    DROP POLICY IF EXISTS "Owner delete upi-qr" ON storage.objects;
    CREATE POLICY "Owner delete upi-qr"
      ON storage.objects FOR DELETE
      TO authenticated
      USING (bucket_id = 'upi-qr' AND public.is_owner());
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 10. GRANTS FOR AUTHENTICATED ROLE
-- ----------------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
-- Audit logs are strictly append-only via SECURITY DEFINER triggers/functions
REVOKE INSERT, UPDATE, DELETE ON public.audit_logs FROM authenticated;
GRANT SELECT ON public.audit_logs TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.receipt_seq TO authenticated;
-- Revoke PUBLIC/anon execution on privileged SECURITY DEFINER RPCs
REVOKE EXECUTE ON FUNCTION public.record_payment(uuid, numeric, public.payment_method, date, text, text, uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.confirm_payment(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.reject_payment(uuid, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.update_payment(uuid, numeric, public.payment_method, date, text, text, uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.void_payment(uuid, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.record_lift(uuid, uuid, integer, date, numeric, public.payment_method, text, date, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.apply_post_lift_adjustment(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.reverse_lift(uuid, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.recalculate_member_instalments(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.reallocate_member_payments(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.current_user_role() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_owner() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_staff_or_owner() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_own_member(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_member_of_group(uuid) FROM PUBLIC;

-- Explicitly grant execution to authenticated users (and helper functions used inside RLS policies)
GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_owner() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_staff_or_owner() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_own_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_member_of_group(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.compute_due_date(date, integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.compute_payout_amount(numeric, numeric, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_payment(uuid, numeric, public.payment_method, date, text, text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_payment(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reject_payment(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_payment(uuid, numeric, public.payment_method, date, text, text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.void_payment(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_lift(uuid, uuid, integer, date, numeric, public.payment_method, text, date, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.apply_post_lift_adjustment(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reverse_lift(uuid, text) TO authenticated;
