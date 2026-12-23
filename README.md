# Kubera Chit Funds

> **"Plan Today... Prosper Tomorrow..."** — குபேரா சிட் ஃபண்ட்ஸ்

A production-ready, responsive Next.js + Supabase web application for managing **₹1,00,000 / 20-month / 20-member** chit funds with strict Postgres Row Level Security (RLS), bilingual Tamil & English WhatsApp reminders, UPI QR verification, printable receipts, styled Excel/CSV exports, interactive 3D visualizations (with automatic 2D fallback), and installable PWA support.

---

## Key Features

- **Role-Based Security (enforced in Postgres RLS)**
  - **Owner**: full access, confirm/reject member UPI submissions, record/reverse lifts, apply post-lift adjustments, upload UPI QR, create Staff & Member logins, view full audit log, delete records.
  - **Staff**: add members, record/edit/undo payments, view groups/lifts/reports, log WhatsApp reminders — **cannot delete** data, cannot record lifts, and cannot confirm pending member UPI submissions.
  - **Member**: separate portal login (`/portal`) showing **only their own** 20-stamp passbook, receipts, lift status, and the owner's UPI QR submission screen (`/portal/pay`).
- **Chit Fund Scheme Engine**
  - ₹1,00,000 chit, 20 months, 20 slots per group (multiple groups supported).
  - Payout schedule: Month 1 = ₹95,000 rising ₹1,000 monthly to Month 20 = ₹1,14,000.
  - Instalments auto-created on member enrolment (all 20 months) with **short-month due-day clamping** (29–31 clamped to Feb 28/29, Apr/Jun/Sep/Nov 30).
  - Post-lift rule: ₹5,000 up to & including lift month, ₹6,000 afterwards. **Already-paid post-lift instalments are never silently altered** — they are flagged for explicit owner review (`+₹1,000`).
  - Partial & multi-month advance payments automatically FIFO-allocate across instalments and recalculate every balance on create, edit, confirm, or undo.
- **Signature UX**
  - **3D Chit Wheel** (20 coins: gold lifted, glowing emerald current, dim upcoming; tap to inspect; auto 2D fallback on weak devices / reduced motion).
  - **3D Collection Pot** filling up with monthly collections.
  - **20-Stamp Member Passbook** with 3D flip animation to "PAID".
  - **"Today" Checklist**: overdue, due today, next 3 & 7 days with one-tap Paid, Undo, and bilingual Tamil/English `wa.me` reminders (logged automatically).
  - **3-Tap Payment Entry**, global search (`⌘K` / `Ctrl+K`), coin celebration animation, printable receipt (`/payments/[id]/receipt`), CSV & Excel (`.xlsx`) exports.
  - Light ivory (`#FAF8F2`) & Dark mode, Tamil typography (`Noto Sans Tamil`), tabular numerals (`tabular-nums`), accessible icon+label status badges, and installable PWA.

---

## Local Setup

### 1. Install Dependencies
```bash
npm install
```

### 2. Create a Supabase Project & Run Migration
1. Create a project at [supabase.com](https://supabase.com) (recommended region: **Mumbai / South Asia**).
2. Open **SQL Editor → New Query**.
3. Paste and run the entire contents of [`supabase/migrations/0001_initial_schema.sql`](supabase/migrations/0001_initial_schema.sql).
   - This creates all tables, triggers, balance/lift RPC functions, RLS policies, immutable audit logs, and the `upi-qr` Storage bucket.
4. Enable **Email** sign-in under **Authentication → Sign In / Providers**.

### 3. Configure Environment Variables
```bash
cp .env.example .env.local
```
Fill in values from **Supabase → Project Settings → API**:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` *(server-only — never expose publicly; used when Owner creates Staff/Member logins)*
- `NEXT_PUBLIC_APP_URL` (`http://localhost:3000` locally)

### 4. Bootstrap the First Owner Account
1. In **Supabase → Authentication → Users → Add user**, create your Owner email + password (check **Auto Confirm User**).
2. Run this once in **SQL Editor**:
```sql
UPDATE public.profiles
SET role = 'owner', full_name = 'Kubera Owner'
WHERE email = 'your-owner-email@example.com';
```

### 5. Run Locally
```bash
npm run dev
```
Open `http://localhost:3000` and sign in with your Owner account.

---

## Running Automated Tests

```bash
npm test
```

Runs:
- `tests/chit-domain.test.ts` — payouts, short-month due-day clamping (incl. leap year Feb 29), 20-instalment schedules, reminder categories, INR formatting, bilingual Tamil & English `wa.me` links.
- `tests/database-rls.test.ts` — executes the **exact production SQL migration** inside real PostgreSQL (**PGlite**) verifying:
  - 20 instalments auto-created on member enrolment
  - Short-month due dates (29–31, non-leap Feb 28 & leap Feb 29)
  - Partial & multi-month advance payments + edit + undo balance recalculation
  - Lift raising later unpaid instalments to ₹6,000 while **never silently altering already-paid instalments**
  - One lift per month per group & one lift per member
  - Member UPI submission staying pending until Owner confirms
  - RLS isolation (members cannot read others' data, staff cannot delete, role self-escalation blocked, audit logs immutable)

Type-check and production build:
```bash
npm run typecheck
npm run build
```

---

## Deploying to Vercel

1. Push this repository to GitHub / GitLab / Bitbucket.
2. Import the project in [vercel.com/new](https://vercel.com/new).
3. Add Environment Variables in Vercel Project Settings:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `NEXT_PUBLIC_APP_URL` (your `https://your-app.vercel.app` domain)
4. Deploy!
5. In **Supabase → Authentication → URL Configuration**, set **Site URL** to your Vercel domain and add `https://your-app.vercel.app/auth/callback` to **Redirect URLs**.
6. On phone, open your Vercel URL and choose **"Add to Home Screen"** to install Kubera Chit Funds as a standalone PWA.

---

## Project Structure

```text
supabase/migrations/
  0001_initial_schema.sql   # Full schema, triggers, RPCs, RLS & storage bucket
src/
  app/
    (app)/                  # Owner & Staff workspace (sidebar + bottom nav)
      page.tsx              # Dashboard (3D Pot, Chit Wheel, Recharts)
      today/                # One-tap Today collection & WhatsApp checklist
      groups/ & groups/[id] # Chit group management & 20-coin Chit Wheel
      members/ & members/[id] # Directory & 20-stamp flip passbook
      payments/ & [id]/receipt # Payments, UPI approvals, edit/undo, receipts
      lifts/                # Lifts, payouts & post-lift review queue
      reminders/            # Bilingual WhatsApp reminder log
      reports/              # Collection, Overdue, Ledger, Payouts + CSV/XLSX
      audit/                # Immutable audit log viewer
      settings/             # UPI QR upload & Staff/Owner account management
    portal/                 # Separate Member portal (own passbook & UPI pay)
    api/reports/export/     # Streaming CSV & Excel (.xlsx) generator
    login/                  # Unified role-aware login page
  components/three/         # Lazy-loaded React Three Fiber 3D + 2D fallbacks
  lib/domain/chit.ts        # Pure chit scheme math & bilingual templates
  lib/actions/              # Server actions for all mutations
tests/                      # Vitest domain + real Postgres RLS tests
```
