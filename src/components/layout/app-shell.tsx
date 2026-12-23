"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  CalendarCheck,
  Layers,
  Users,
  IndianRupee,
  Trophy,
  BarChart3,
  MessageSquareText,
  Settings,
  ScrollText,
  Search,
  LogOut,
  Coins,
  Plus,
  Menu,
  X,
  ShieldCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { GlobalSearch } from "@/components/layout/global-search";
import { QuickPayDialog, type QuickMemberOption } from "@/components/payments/quick-pay-dialog";
import { CoinCelebrationProvider } from "@/components/coin-celebration";
import type { Profile } from "@/types/database";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/today", label: "Today", icon: CalendarCheck },
  { href: "/groups", label: "Groups", icon: Layers },
  { href: "/members", label: "Members", icon: Users },
  { href: "/payments", label: "Payments", icon: IndianRupee },
  { href: "/lifts", label: "Lifts & Payouts", icon: Trophy, ownerOrView: true },
  { href: "/reminders", label: "Reminders", icon: MessageSquareText },
  { href: "/reports", label: "Reports", icon: BarChart3 },
  { href: "/audit", label: "Audit Log", icon: ScrollText },
  { href: "/settings", label: "Settings & UPI", icon: Settings, ownerOnly: false },
];

const MOBILE_TABS = [
  { href: "/", label: "Home", icon: LayoutDashboard },
  { href: "/today", label: "Today", icon: CalendarCheck },
  { href: "/groups", label: "Groups", icon: Layers },
  { href: "/payments", label: "Payments", icon: IndianRupee },
];

export function AppShell({
  profile,
  quickMembers,
  pendingUpiCount = 0,
  children,
}: {
  profile: Profile;
  quickMembers: QuickMemberOption[];
  pendingUpiCount?: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [searchOpen, setSearchOpen] = useState(false);
  const [quickPayOpen, setQuickPayOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <CoinCelebrationProvider>
      <div className="min-h-screen flex flex-col lg:flex-row bg-background overflow-x-clip">
        {/* Desktop Royal Navy Sidebar */}
        <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 bg-sidebar text-sidebar-foreground border-r border-sidebar-border z-30 no-print">
          <div className="treasury-accent-bar h-1 w-full shrink-0" />

          <div className="px-5 py-5 flex items-center gap-3 border-b border-sidebar-border">
            <div className="h-10 w-10 rounded-xl bg-gold/20 border border-gold/40 flex items-center justify-center shrink-0">
              <Coins className="h-5 w-5 text-gold" />
            </div>
            <div className="min-w-0">
              <div className="font-display font-bold text-base leading-tight truncate text-ivory">
                Kubera Chit Funds
              </div>
              <div className="text-[10px] tracking-wider uppercase text-gold font-semibold">
                Plan Today... Prosper Tomorrow...
              </div>
            </div>
          </div>

          {/* 3-Tap Quick Record CTA */}
          <div className="px-4 pt-4 pb-2 space-y-2">
            <Button
              variant="gold"
              className="w-full justify-center"
              onClick={() => setQuickPayOpen(true)}
            >
              <Plus className="h-4 w-4" />
              Record Payment
            </Button>
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="w-full flex items-center justify-between rounded-xl bg-white/8 hover:bg-white/12 px-3 py-2 text-xs text-sidebar-muted transition-colors cursor-pointer border border-white/10"
            >
              <span className="flex items-center gap-2">
                <Search className="h-3.5 w-3.5" />
                Search...
              </span>
              <kbd className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-mono">⌘K</kbd>
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                    active
                      ? "bg-sidebar-accent text-gold font-semibold border border-gold/25"
                      : "text-sidebar-muted hover:bg-white/6 hover:text-ivory"
                  )}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon className={cn("h-4 w-4 shrink-0", active && "text-gold")} />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.href === "/payments" && pendingUpiCount > 0 && (
                    <Badge variant="gold" className="px-1.5 py-0 text-[10px]">
                      {pendingUpiCount}
                    </Badge>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Profile & Sign out */}
          <div className="p-3 border-t border-sidebar-border space-y-2">
            <div className="flex items-center justify-between px-2">
              <div className="min-w-0">
                <div className="text-xs font-bold text-ivory truncate">
                  {profile.full_name || profile.email}
                </div>
                <div className="flex items-center gap-1 text-[10px] text-gold uppercase font-semibold tracking-wider">
                  <ShieldCheck className="h-3 w-3" />
                  {profile.role}
                </div>
              </div>
              <ThemeToggle className="text-ivory hover:bg-white/10" />
            </div>
            <form action="/auth/signout" method="post">
              <button
                type="submit"
                className="w-full flex items-center justify-center gap-2 rounded-xl border border-white/15 py-2 text-xs font-semibold text-sidebar-muted hover:bg-white/10 hover:text-ivory transition-colors cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </form>
          </div>
        </aside>

        {/* Main column */}
        <div className="flex-1 lg:pl-64 flex flex-col min-h-screen min-w-0">
          {/* Mobile / Tablet Top Bar */}
          <header className="lg:hidden sticky top-0 z-20 bg-navy text-ivory border-b border-sidebar-border no-print">
            <div className="treasury-accent-bar h-1 w-full" />
            <div className="flex items-center justify-between px-3 py-2.5 gap-2">
              <Link href="/" className="flex items-center gap-2 min-w-0">
                <div className="h-8 w-8 rounded-lg bg-gold/20 border border-gold/40 flex items-center justify-center shrink-0">
                  <Coins className="h-4 w-4 text-gold" />
                </div>
                <div className="min-w-0">
                  <div className="font-display font-bold text-sm leading-tight truncate">
                    Kubera Chits
                  </div>
                  <div className="text-[9px] text-gold uppercase tracking-wider truncate">
                    {profile.role}
                  </div>
                </div>
              </Link>
              <div className="flex items-center gap-1 shrink-0">
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-ivory hover:bg-white/10 h-8.5 w-8.5"
                  onClick={() => setSearchOpen(true)}
                  aria-label="Global search"
                >
                  <Search className="h-4 w-4" />
                </Button>
                <Button
                  variant="gold"
                  size="sm"
                  className="h-8 px-2.5 text-xs"
                  onClick={() => setQuickPayOpen(true)}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Pay
                </Button>
                <ThemeToggle className="text-ivory hover:bg-white/10 h-8.5 w-8.5" />
              </div>
            </div>
          </header>

          {/* Content */}
          <main className="flex-1 w-full max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-8 py-4 sm:py-6 pb-24 lg:pb-8 min-w-0">
            {children}
          </main>
        </div>

        {/* Mobile Bottom Navigation */}
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-card/95 backdrop-blur-md border-t border-border grid grid-cols-5 px-1 pb-[env(safe-area-inset-bottom)] no-print"
        >
          {MOBILE_TABS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center justify-center py-2 gap-0.5 text-[10px] font-semibold transition-colors",
                  active ? "text-navy dark:text-gold" : "text-muted-foreground"
                )}
              >
                <div className="relative">
                  <Icon className="h-5 w-5" />
                  {item.href === "/payments" && pendingUpiCount > 0 && (
                    <span className="absolute -right-2 -top-1 rounded-full bg-gold text-navy-deep text-[9px] font-bold px-1 leading-tight">
                      {pendingUpiCount}
                    </span>
                  )}
                </div>
                <span>{item.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className="flex flex-col items-center justify-center py-2 gap-0.5 text-[10px] font-semibold text-muted-foreground cursor-pointer"
          >
            <Menu className="h-5 w-5" />
            <span>More</span>
          </button>
        </nav>

        {/* Mobile "More" Drawer Sheet */}
        {moreOpen && (
          <div className="lg:hidden fixed inset-0 z-50 bg-navy-deep/60 backdrop-blur-[2px] flex items-end no-print">
            <div className="w-full rounded-t-3xl bg-card border-t border-border p-4 pb-8 space-y-3 max-h-[82vh] overflow-y-auto">
              <div className="flex items-center justify-between pb-2 border-b border-border">
                <div>
                  <div className="font-bold text-sm">{profile.full_name || profile.email}</div>
                  <div className="text-[11px] uppercase tracking-wider text-emerald-brand dark:text-[#5CD3A4] font-semibold">
                    {profile.role} account
                  </div>
                </div>
                <Button variant="ghost" size="icon" onClick={() => setMoreOpen(false)} aria-label="Close menu">
                  <X className="h-5 w-5" />
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {NAV_ITEMS.filter((i) => !MOBILE_TABS.some((m) => m.href === i.href)).map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMoreOpen(false)}
                      className={cn(
                        "flex items-center gap-2.5 rounded-xl border border-border p-3 text-xs font-semibold",
                        isActive(item.href) ? "bg-navy text-gold border-navy dark:bg-gold dark:text-navy-deep" : "bg-background"
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
              <form action="/auth/signout" method="post" className="pt-2">
                <Button type="submit" variant="outline" className="w-full">
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </Button>
              </form>
            </div>
          </div>
        )}

        <GlobalSearch open={searchOpen} onOpenChange={setSearchOpen} />
        <QuickPayDialog
          open={quickPayOpen}
          onOpenChange={setQuickPayOpen}
          members={quickMembers}
        />
      </div>
    </CoinCelebrationProvider>
  );
}
