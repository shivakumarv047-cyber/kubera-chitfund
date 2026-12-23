"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { Trophy, Sparkles, Clock, Box, Circle } from "lucide-react";
import { formatINR } from "@/lib/domain/chit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { ChitWheelMonth } from "./chit-wheel-3d";

const ChitWheel3D = dynamic(() => import("./chit-wheel-3d"), {
  ssr: false,
  loading: () => <div className="h-[260px] sm:h-[300px] w-full rounded-2xl bg-secondary/50 animate-pulse" />,
});

function canUse3D(): boolean {
  if (typeof window === "undefined") return false;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return false;
  // Detect weak devices (< 4 cores or < 2GB RAM)
  const nav = navigator as Navigator & { deviceMemory?: number };
  if (typeof nav.hardwareConcurrency === "number" && nav.hardwareConcurrency < 4) return false;
  if (typeof nav.deviceMemory === "number" && nav.deviceMemory < 2) return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

export function ChitWheel({ months }: { months: ChitWheelMonth[] }) {
  const defaultCurrent = months.find((m) => m.status === "current")?.month ?? months[0]?.month ?? 1;
  const [selectedMonth, setSelectedMonth] = useState(defaultCurrent);
  const [use3D, setUse3D] = useState(false);
  const [supports3D, setSupports3D] = useState(false);

  useEffect(() => {
    const ok = canUse3D();
    setSupports3D(ok);
    setUse3D(ok);
  }, []);

  const selected = months.find((m) => m.month === selectedMonth) ?? months[0];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-3 text-xs flex-wrap">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <span className="h-2.5 w-2.5 rounded-full bg-gold" /> Gold = Lifted
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-brand" /> Emerald = Current
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-muted-foreground">
            <span className="h-2.5 w-2.5 rounded-full bg-[#40527A]" /> Dim = Upcoming
          </span>
        </div>
        {supports3D && (
          <Button
            variant="outline"
            size="sm"
            className="h-7 text-[11px]"
            onClick={() => setUse3D((v) => !v)}
          >
            {use3D ? <Circle className="h-3 w-3" /> : <Box className="h-3 w-3" />}
            {use3D ? "2D View" : "3D View"}
          </Button>
        )}
      </div>

      {use3D ? (
        <ChitWheel3D
          months={months}
          selectedMonth={selectedMonth}
          onSelect={(m) => setSelectedMonth(m.month)}
        />
      ) : (
        /* Lightweight 2D Interactive Coin Ring Fallback */
        <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-10 gap-2 py-2">
          {months.map((m) => {
            const active = m.month === selectedMonth;
            return (
              <button
                key={m.month}
                type="button"
                onClick={() => setSelectedMonth(m.month)}
                className={`aspect-square rounded-full border-2 flex flex-col items-center justify-center transition-all cursor-pointer tabular-money ${
                  m.status === "lifted"
                    ? "bg-gradient-to-br from-[#FFE07D] to-gold border-[#B37A00] text-navy-deep"
                    : m.status === "current"
                      ? "bg-emerald-brand border-[#5CD3A4] text-white shadow-[0_0_16px_rgba(17,138,91,0.5)]"
                      : "bg-secondary border-border text-muted-foreground"
                } ${active ? "ring-2 ring-gold ring-offset-2 scale-105" : ""}`}
                aria-label={`Month ${m.month}, ${m.status}`}
              >
                <span className="text-[11px] font-black leading-none">M{m.month}</span>
                {m.status === "lifted" && <Trophy className="h-2.5 w-2.5 mt-0.5" />}
                {m.status === "current" && <Sparkles className="h-2.5 w-2.5 mt-0.5" />}
              </button>
            );
          })}
        </div>
      )}

      {/* Quick coin selector strip (works cleanly with 3D or touch!) */}
      {use3D && (
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {months.map((m) => (
            <button
              key={m.month}
              type="button"
              onClick={() => setSelectedMonth(m.month)}
              className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold border cursor-pointer transition-colors ${
                m.month === selectedMonth
                  ? "bg-navy text-gold border-navy dark:bg-gold dark:text-navy-deep"
                  : m.status === "lifted"
                    ? "bg-[#FDEAB8] text-[#6B4A00] border-gold/50 dark:bg-[#3A2B05] dark:text-[#F8CC57]"
                    : m.status === "current"
                      ? "bg-[#E6F6EF] text-[#0B6642] border-emerald-brand/50 dark:bg-[#0D3124] dark:text-[#5CD3A4]"
                      : "bg-card text-muted-foreground border-border"
              }`}
            >
              M{m.month}
            </button>
          ))}
        </div>
      )}

      {/* Selected month details */}
      {selected && (
        <div className="rounded-xl border border-gold/40 bg-secondary/40 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-sm">Month {selected.month}</span>
              {selected.status === "lifted" && (
                <Badge variant="gold"><Trophy className="h-3 w-3" />Lifted</Badge>
              )}
              {selected.status === "current" && (
                <Badge variant="emerald"><Sparkles className="h-3 w-3" />Current</Badge>
              )}
              {selected.status === "upcoming" && (
                <Badge variant="secondary"><Clock className="h-3 w-3" />Upcoming</Badge>
              )}
            </div>
            <div className="text-xs text-muted-foreground">
              {selected.liftedMemberName
                ? `Lifted by ${selected.liftedMemberName}`
                : "Not yet lifted for this month"}
            </div>
          </div>
          <div className="flex gap-4 text-xs tabular-money">
            <div>
              <div className="text-muted-foreground text-[10px] uppercase">Payout</div>
              <div className="font-extrabold text-sm text-navy dark:text-gold">
                {formatINR(selected.payoutAmount)}
              </div>
            </div>
            <div>
              <div className="text-muted-foreground text-[10px] uppercase">Collected</div>
              <div className="font-extrabold text-sm text-emerald-brand dark:text-[#5CD3A4]">
                {formatINR(selected.collected)}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
