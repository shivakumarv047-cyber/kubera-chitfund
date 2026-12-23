import { Suspense } from "react";
import { ShieldCheck, Sparkles, Coins, Users } from "lucide-react";
import { LoginForm } from "@/components/auth/login-form";
import { ThemeToggle } from "@/components/theme-toggle";

export default function LoginPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <div className="treasury-accent-bar h-1.5 w-full" />

      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>

      <div className="flex-1 grid lg:grid-cols-2">
        {/* Left Festive Treasury Hero (hidden on small mobile, condensed header shown on card) */}
        <div className="hidden lg:flex flex-col justify-between bg-navy text-ivory p-12 relative overflow-hidden">
          <div
            aria-hidden
            className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-gold/15 blur-3xl"
          />
          <div
            aria-hidden
            className="absolute -left-20 bottom-10 h-72 w-72 rounded-full bg-emerald-brand/20 blur-3xl"
          />

          <div className="relative z-10 flex items-center gap-3">
            <div className="h-12 w-12 rounded-2xl bg-gold/20 border border-gold/40 flex items-center justify-center">
              <Coins className="h-6 w-6 text-gold" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-ivory">
                Kubera Chit Funds
              </h1>
              <p className="text-xs font-medium text-gold tracking-wider uppercase">
                குபேரா சிட் ஃபண்ட்ஸ்
              </p>
            </div>
          </div>

          <div className="relative z-10 space-y-6 max-w-md">
            <div className="inline-flex items-center gap-2 rounded-full bg-gold/15 border border-gold/30 px-3.5 py-1.5 text-xs font-semibold text-gold">
              <Sparkles className="h-3.5 w-3.5" />
              Plan Today... Prosper Tomorrow...
            </div>
            <h2 className="font-display text-4xl font-bold leading-tight text-ivory">
              A Festive Treasury Built on Trust &amp; Transparency.
            </h2>
            <p className="text-sm text-[#CBD5EC] leading-relaxed">
              Manage ₹1,00,000 chit groups across 20 months with automated instalment tracking,
              instant UPI verification, bilingual Tamil &amp; English WhatsApp reminders, and
              role-secured member passbooks.
            </p>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <div className="rounded-xl bg-white/5 border border-white/10 p-3.5">
                <ShieldCheck className="h-5 w-5 text-gold mb-2" />
                <div className="text-xs font-bold text-ivory">Row-Level Security</div>
                <div className="text-[11px] text-[#B8C4E0]">Owner, Staff &amp; Member isolation enforced in Postgres</div>
              </div>
              <div className="rounded-xl bg-white/5 border border-white/10 p-3.5">
                <Users className="h-5 w-5 text-[#5CD3A4] mb-2" />
                <div className="text-xs font-bold text-ivory">₹95k → ₹1.14L Payouts</div>
                <div className="text-[11px] text-[#B8C4E0]">20-slot automatic schedules with short-month safety</div>
              </div>
            </div>
          </div>

          <div className="relative z-10 text-xs text-[#93A5CC]">
            Kubera Chit Funds • Secure Treasury Platform
          </div>
        </div>

        {/* Right Sign-In Card */}
        <div className="flex items-center justify-center p-5 sm:p-8 lg:p-12">
          <div className="w-full max-w-md space-y-6">
            <div className="text-center lg:text-left space-y-2">
              <div className="inline-flex lg:hidden items-center justify-center h-12 w-12 rounded-2xl bg-navy text-gold mb-1">
                <Coins className="h-6 w-6" />
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-foreground">
                Kubera Chit Funds
              </h2>
              <p className="text-xs sm:text-sm font-medium text-emerald-brand dark:text-[#5CD3A4]">
                Plan Today... Prosper Tomorrow...
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-card p-5 sm:p-7 shadow-[0_8px_30px_rgba(11,34,89,0.08)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.4)]">
              <div className="mb-5">
                <h3 className="text-lg font-bold text-foreground">Sign In</h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Owner, Staff, and Member accounts use the same secure login.
                </p>
              </div>
              <Suspense fallback={<div className="h-48 animate-pulse rounded-xl bg-muted" />}>
                <LoginForm />
              </Suspense>
            </div>

            <p className="text-center text-xs text-muted-foreground">
              Need an account? Ask the Kubera Chit Funds Owner to create your Staff or Member login.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
