"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { formatINR } from "@/lib/domain/chit";

const CollectionPot3D = dynamic(() => import("./collection-pot-3d"), {
  ssr: false,
  loading: () => <div className="h-[190px] w-full rounded-2xl bg-secondary/50 animate-pulse" />,
});

function canUse3D(): boolean {
  if (typeof window === "undefined") return false;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

export function CollectionPot({
  collected,
  expected,
}: {
  collected: number;
  expected: number;
}) {
  const ratio = expected > 0 ? Math.max(0, Math.min(1, collected / expected)) : 0;
  const pct = Math.round(ratio * 100);
  const [use3D, setUse3D] = useState(false);

  useEffect(() => {
    setUse3D(canUse3D());
  }, []);

  return (
    <div className="space-y-3">
      {use3D ? (
        <CollectionPot3D fillRatio={ratio} />
      ) : (
        /* Smooth 2D Treasury Pot Fallback */
        <div className="h-[190px] w-full rounded-2xl bg-gradient-to-b from-[#0B2259]/5 to-[#F2B522]/15 dark:from-[#050D21] dark:to-[#0E1F47] flex items-center justify-center">
          <div className="relative h-36 w-36 rounded-b-[42%] rounded-t-[20%] border-4 border-gold bg-navy overflow-hidden shadow-inner">
            <div
              className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-[#C78900] via-gold to-[#FFE07D] transition-all duration-700"
              style={{ height: `${Math.max(4, pct)}%` }}
            />
            <div className="relative z-10 h-full flex flex-col items-center justify-center text-white drop-shadow">
              <div className="text-3xl font-black tabular-money">{pct}%</div>
              <div className="text-[10px] font-bold uppercase tracking-wider">Filled</div>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-1.5">
        <div className="flex justify-between text-xs tabular-money">
          <span className="font-bold text-emerald-brand dark:text-[#5CD3A4]">
            {formatINR(collected)} collected
          </span>
          <span className="text-muted-foreground font-semibold">
            {pct}% of {formatINR(expected)}
          </span>
        </div>
        <div className="h-2 w-full rounded-full bg-secondary overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-brand via-gold to-gold transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    </div>
  );
}
