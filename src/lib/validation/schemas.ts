import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const groupSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, "Group code is required")
    .max(20, "Keep code under 20 characters")
    .transform((v) => v.toUpperCase()),
  name: z.string().trim().min(2, "Group name is required").max(80),
  chit_amount: z.coerce.number().positive().default(100000),
  duration_months: z.coerce.number().int().min(1).max(120).default(20),
  max_members: z.coerce.number().int().min(1).max(120).default(20),
  base_instalment: z.coerce.number().positive().default(5000),
  post_lift_instalment: z.coerce.number().positive().default(6000),
  base_payout: z.coerce.number().positive().default(95000),
  payout_increment: z.coerce.number().min(0).default(1000),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Select a valid start date"),
  due_day: z.coerce.number().int().min(1).max(31, "Due day must be between 1 and 31"),
  status: z.enum(["active", "completed", "archived"]).default("active"),
  notes: z.string().max(500).optional().nullable(),
});

export const memberSchema = z.object({
  group_id: z.string().uuid("Please select a group"),
  slot_number: z.coerce.number().int().min(1, "Slot must be >= 1").max(120),
  name: z.string().trim().min(2, "Member name is required").max(100),
  phone: z.string().trim().min(8, "Enter a valid phone number").max(20),
  whatsapp: z.string().trim().max(20).optional().nullable(),
  email: z.string().trim().email("Invalid email").optional().or(z.literal("")).nullable(),
  address: z.string().trim().max(400).optional().nullable(),
  nominee_name: z.string().trim().max(100).optional().nullable(),
  nominee_relation: z.string().trim().max(60).optional().nullable(),
  nominee_phone: z.string().trim().max(20).optional().nullable(),
  guarantor_name: z.string().trim().max(100).optional().nullable(),
  guarantor_phone: z.string().trim().max(20).optional().nullable(),
  guarantor_address: z.string().trim().max(400).optional().nullable(),
  preferred_language: z.enum(["en", "ta"]).default("en"),
  notes: z.string().trim().max(500).optional().nullable(),
  create_portal_login: z.boolean().optional().default(false),
  portal_password: z.string().optional().nullable(),
});

export const paymentSchema = z.object({
  member_id: z.string().uuid("Please select a member"),
  amount: z.coerce.number().positive("Amount must be greater than ₹0"),
  method: z.enum(["cash", "upi", "bank", "cheque", "other"]),
  payment_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Select a valid date"),
  reference_number: z.string().trim().max(100).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
  target_instalment_id: z.string().uuid().optional().nullable().or(z.literal("")),
});

export const memberUpiPaymentSchema = z.object({
  member_id: z.string().uuid(),
  amount: z.coerce.number().positive("Amount must be greater than ₹0"),
  reference_number: z
    .string()
    .trim()
    .min(6, "Enter your UPI UTR / reference number (at least 6 characters)")
    .max(60),
  payment_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  notes: z.string().trim().max(300).optional().nullable(),
  target_instalment_id: z.string().uuid().optional().nullable().or(z.literal("")),
});

export const liftSchema = z.object({
  group_id: z.string().uuid("Select a group"),
  member_id: z.string().uuid("Select a member"),
  month_number: z.coerce.number().int().min(1).max(120),
  lift_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  paid_out_amount: z.coerce.number().min(0).default(0),
  payout_method: z.enum(["cash", "upi", "bank", "cheque", "other"]).optional().nullable(),
  payout_reference: z.string().trim().max(100).optional().nullable(),
  payout_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .nullable()
    .or(z.literal("")),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const upiSettingsSchema = z.object({
  upi_id: z.string().trim().max(120).optional().nullable(),
  payee_name: z.string().trim().min(2).max(120),
  instructions_en: z.string().trim().max(500).optional().nullable(),
  instructions_ta: z.string().trim().max(500).optional().nullable(),
});

export const staffInviteSchema = z.object({
  full_name: z.string().trim().min(2, "Full name is required"),
  email: z.string().email("Valid email is required"),
  phone: z.string().trim().max(20).optional().nullable(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  role: z.enum(["staff", "owner"]).default("staff"),
});
