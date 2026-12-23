"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import { IndianRupee } from "lucide-react";
import { formatINR } from "@/lib/domain/chit";

interface CoinCelebrationContextValue {
  celebrate: (amount?: number) => void;
}

const CoinCelebrationContext = createContext<CoinCelebrationContextValue>({
  celebrate: () => {},
});

export function useCoinCelebration() {
  return useContext(CoinCelebrationContext);
}

export function CoinCelebrationProvider({ children }: { children: React.ReactNode }) {
  const [burst, setBurst] = useState<{ id: number; amount?: number } | null>(null);

  const celebrate = useCallback((amount?: number) => {
    if (typeof window !== "undefined") {
      const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      if (reduced) return;
    }
    const id = Date.now();
    setBurst({ id, amount });
    setTimeout(() => {
      setBurst((curr) => (curr?.id === id ? null : curr));
    }, 1250);
  }, []);

  return (
    <CoinCelebrationContext.Provider value={{ celebrate }}>
      {children}
      {burst && (
        <div
          key={burst.id}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[100] flex items-center justify-center"
        >
          <div className="animate-coin-celebration flex flex-col items-center gap-2">
            <div className="h-24 w-24 rounded-full bg-gradient-to-br from-[#FFE07D] via-gold to-[#C78900] border-4 border-[#FFF3C4] shadow-[0_12px_40px_rgba(242,181,34,0.6)] flex items-center justify-center">
              <div className="h-16 w-16 rounded-full border-2 border-[#B37A00]/60 flex items-center justify-center">
                <IndianRupee className="h-9 w-9 text-navy-deep stroke-[2.5]" />
              </div>
            </div>
            {burst.amount ? (
              <div className="rounded-full bg-navy text-gold px-4 py-1 text-sm font-bold tabular-money shadow-lg border border-gold/40">
                +{formatINR(burst.amount)} Saved!
              </div>
            ) : null}
          </div>
        </div>
      )}
    </CoinCelebrationContext.Provider>
  );
}
