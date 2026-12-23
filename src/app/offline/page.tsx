import Link from "next/link";
import { WifiOff, Coins } from "lucide-react";

export default function OfflinePage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-6">
      <div className="max-w-sm w-full rounded-2xl border border-border bg-card p-6 text-center space-y-4">
        <div className="mx-auto h-14 w-14 rounded-2xl bg-navy text-gold flex items-center justify-center">
          <WifiOff className="h-7 w-7" />
        </div>
        <div className="space-y-1">
          <h1 className="font-display text-xl font-bold flex items-center justify-center gap-1.5">
            <Coins className="h-5 w-5 text-gold" />
            You&apos;re Offline
          </h1>
          <p className="text-xs text-muted-foreground">
            Kubera Chit Funds needs a connection to sync live balances and receipts. Please reconnect and try again.
          </p>
        </div>
        <Link
          href="/"
          className="inline-flex items-center justify-center rounded-xl bg-gold text-navy-deep px-4 py-2 text-xs font-bold"
        >
          Retry
        </Link>
      </div>
    </div>
  );
}
