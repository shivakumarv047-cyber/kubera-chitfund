import Link from "next/link";
import { Coins, LogOut, QrCode, BookOpen } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { ThemeToggle } from "@/components/theme-toggle";
import { CoinCelebrationProvider } from "@/components/coin-celebration";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireRole(["member", "owner", "staff"]);

  return (
    <CoinCelebrationProvider>
      <div className="min-h-screen flex flex-col bg-background overflow-x-clip">
        <header className="sticky top-0 z-20 bg-navy text-ivory border-b border-sidebar-border no-print">
          <div className="treasury-accent-bar h-1 w-full" />
          <div className="max-w-4xl mx-auto px-3 sm:px-6 py-3 flex items-center justify-between gap-2">
            <Link href="/portal" className="flex items-center gap-2.5 min-w-0">
              <div className="h-9 w-9 rounded-xl bg-gold/20 border border-gold/40 flex items-center justify-center shrink-0">
                <Coins className="h-5 w-5 text-gold" />
              </div>
              <div className="min-w-0">
                <div className="font-display font-bold text-sm sm:text-base leading-tight truncate">
                  Kubera Chit Funds
                </div>
                <div className="text-[10px] text-gold tracking-wider uppercase truncate">
                  Member Passbook
                </div>
              </div>
            </Link>
            <div className="flex items-center gap-1.5">
              <ThemeToggle className="text-ivory hover:bg-white/10" />
              <form action="/auth/signout" method="post">
                <button
                  type="submit"
                  className="flex items-center gap-1.5 rounded-xl border border-white/20 px-2.5 py-1.5 text-xs font-semibold text-ivory hover:bg-white/10 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              </form>
            </div>
          </div>
        </header>

        <main className="flex-1 w-full max-w-4xl mx-auto px-3 sm:px-6 py-5 pb-24">
          <div className="mb-4 flex items-center justify-between flex-wrap gap-2">
            <div>
              <p className="text-xs text-muted-foreground">Vanakkam,</p>
              <h1 className="text-lg sm:text-xl font-bold">{profile.full_name || profile.email}</h1>
            </div>
            <div className="hidden sm:flex items-center gap-2 no-print">
              <Link
                href="/portal"
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-semibold hover:bg-secondary"
              >
                <BookOpen className="h-3.5 w-3.5" />
                My Passbook
              </Link>
              <Link
                href="/portal/pay"
                className="inline-flex items-center gap-1.5 rounded-xl bg-gold text-navy-deep px-3 py-1.5 text-xs font-bold hover:opacity-90"
              >
                <QrCode className="h-3.5 w-3.5" />
                Pay via UPI
              </Link>
            </div>
          </div>
          {children}
        </main>

        <nav className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-card/95 backdrop-blur-md border-t border-border grid grid-cols-2 px-2 pb-[env(safe-area-inset-bottom)] no-print">
          <Link
            href="/portal"
            className="flex flex-col items-center justify-center py-2.5 gap-0.5 text-[11px] font-semibold text-foreground"
          >
            <BookOpen className="h-5 w-5 text-navy dark:text-gold" />
            Passbook
          </Link>
          <Link
            href="/portal/pay"
            className="flex flex-col items-center justify-center py-2.5 gap-0.5 text-[11px] font-semibold text-foreground"
          >
            <QrCode className="h-5 w-5 text-emerald-brand" />
            Pay via UPI
          </Link>
        </nav>
      </div>
    </CoinCelebrationProvider>
  );
}
