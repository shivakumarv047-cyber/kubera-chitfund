export type UserRole = "owner" | "staff" | "member";
export type GroupStatus = "active" | "completed" | "archived";
export type InstalmentStatus = "pending" | "partial" | "paid";
export type PaymentMethod = "cash" | "upi" | "bank" | "cheque" | "other";
export type PaymentStatus = "confirmed" | "pending_confirmation" | "rejected" | "voided";
export type PayoutStatus = "pending" | "partial" | "paid";
export type ReminderLanguage = "en" | "ta";
export type ReminderCategory = "overdue" | "due_today" | "upcoming_3" | "upcoming_7" | "custom";

export interface Profile {
  id: string;
  email: string | null;
  full_name: string;
  phone: string | null;
  role: UserRole;
  is_active: boolean;
  preferred_language: ReminderLanguage;
  created_at: string;
  updated_at: string;
}

export interface Group {
  id: string;
  code: string;
  name: string;
  chit_amount: number;
  duration_months: number;
  max_members: number;
  base_instalment: number;
  post_lift_instalment: number;
  base_payout: number;
  payout_increment: number;
  start_date: string;
  due_day: number;
  status: GroupStatus;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Member {
  id: string;
  group_id: string;
  auth_user_id: string | null;
  slot_number: number;
  name: string;
  phone: string;
  whatsapp: string | null;
  email: string | null;
  address: string | null;
  nominee_name: string | null;
  nominee_relation: string | null;
  nominee_phone: string | null;
  guarantor_name: string | null;
  guarantor_phone: string | null;
  guarantor_address: string | null;
  notes: string | null;
  preferred_language: ReminderLanguage;
  is_active: boolean;
  joined_at: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Instalment {
  id: string;
  group_id: string;
  member_id: string;
  month_number: number;
  due_date: string;
  original_due_amount: number;
  due_amount: number;
  paid_amount: number;
  status: InstalmentStatus;
  is_post_lift: boolean;
  post_lift_review_needed: boolean;
  post_lift_difference: number;
  updated_at: string;
}

export interface Payment {
  id: string;
  receipt_number: string;
  group_id: string;
  member_id: string;
  target_instalment_id: string | null;
  amount: number;
  unallocated_amount: number;
  method: PaymentMethod;
  reference_number: string | null;
  payment_date: string;
  notes: string | null;
  status: PaymentStatus;
  submitted_by: string | null;
  confirmed_by: string | null;
  confirmed_at: string | null;
  void_reason: string | null;
  voided_by: string | null;
  voided_at: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface PaymentAllocation {
  id: string;
  payment_id: string;
  instalment_id: string;
  allocated_amount: number;
  created_at: string;
}

export interface Lift {
  id: string;
  group_id: string;
  member_id: string;
  month_number: number;
  lift_date: string;
  payout_amount: number;
  paid_out_amount: number;
  payout_status: PayoutStatus;
  payout_method: PaymentMethod | null;
  payout_reference: string | null;
  payout_date: string | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface UpiSettings {
  id: string;
  singleton: boolean;
  upi_id: string | null;
  payee_name: string;
  qr_storage_path: string | null;
  qr_public_url: string | null;
  instructions_en: string | null;
  instructions_ta: string | null;
  updated_by: string | null;
  updated_at: string;
}

export interface Reminder {
  id: string;
  group_id: string;
  member_id: string;
  instalment_id: string | null;
  category: ReminderCategory;
  language: ReminderLanguage;
  message: string;
  whatsapp_number: string | null;
  channel: string;
  sent_by: string | null;
  sent_at: string;
}

export interface AuditLog {
  id: string;
  table_name: string;
  record_id: string | null;
  action: string;
  actor_id: string | null;
  actor_role: string | null;
  summary: string | null;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  created_at: string;
}
