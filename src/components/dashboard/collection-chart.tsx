"use client";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

export interface MonthlyChartDatum {
  label: string;
  collected: number;
  expected: number;
}

export function CollectionChart({ data }: { data: MonthlyChartDatum[] }) {
  if (data.length === 0) {
    return (
      <div className="h-56 flex items-center justify-center text-xs text-muted-foreground">
        Create a group &amp; enroll members to see collection trends.
      </div>
    );
  }

  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
          <XAxis dataKey="label" tick={{ fontSize: 11 }} />
          <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
          <Tooltip
            formatter={(val: number) => [`₹${Number(val).toLocaleString("en-IN")}`, ""]}
            contentStyle={{
              borderRadius: "12px",
              border: "1px solid #E5DEC9",
              fontSize: "12px",
            }}
          />
          <Bar dataKey="expected" name="Expected" fill="#0B2259" radius={[6, 6, 0, 0]} opacity={0.35} />
          <Bar dataKey="collected" name="Collected" fill="#118A5B" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
