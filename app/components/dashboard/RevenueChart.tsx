
"use client";

import {
     Area,
     AreaChart,
     CartesianGrid,
     ResponsiveContainer,
     Tooltip,
     XAxis,
     YAxis,
} from "recharts";

export type RevenuePoint = { label: string; billed: number; collected: number };

const BILLED = "#6366f1";
const COLLECTED = "#10b981";

const compact = (v: number, currency: string) =>
     new Intl.NumberFormat("en-US", {
          style: "currency",
          currency,
          notation: "compact",
          maximumFractionDigits: 1,
     }).format(v);

const full = (v: number, currency: string) =>
     new Intl.NumberFormat("en-US", { style: "currency", currency }).format(v);

type TipProps = {
     active?: boolean;
     payload?: ReadonlyArray<{ name?: string | number; value?: number | string; color?: string }>;
     label?: string | number;
     currency: string;
};

function ChartTooltip({ active, payload, label, currency }: TipProps) {
     if (!active || !payload?.length) return null;
     return (
          <div className="rounded-lg border border-border-default bg-bg-card px-3 py-2 text-xs shadow-lg">
               <p className="mb-1 font-semibold text-text-primary">{label}</p>
               {payload.map((p) => (
                    <p key={String(p.name)} className="flex items-center gap-2 text-text-muted">
                         <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
                         {p.name}: <span className="font-medium text-text-primary">{full(Number(p.value), currency)}</span>
                    </p>
               ))}
          </div>
     );
}

export default function RevenueChart({ data, currency }: { data: RevenuePoint[]; currency: string }) {
     const empty = data.every((d) => d.billed === 0 && d.collected === 0);

     if (empty) {
          return (
               <div className="flex h-72 items-center justify-center text-center text-sm text-text-muted">
                    Your chart appears once you send invoices and record payments.
               </div>
          );
     }

     return (
          <div className="text-text-muted">
               <div className="mb-3 flex gap-4 text-xs">
                    <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: BILLED }} />Billed</span>
                    <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: COLLECTED }} />Collected</span>
               </div>
               <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                         <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                              <defs>
                                   <linearGradient id="gBilled" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0%" stopColor={BILLED} stopOpacity={0.25} />
                                        <stop offset="100%" stopColor={BILLED} stopOpacity={0} />
                                   </linearGradient>
                                   <linearGradient id="gCollected" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0%" stopColor={COLLECTED} stopOpacity={0.3} />
                                        <stop offset="100%" stopColor={COLLECTED} stopOpacity={0} />
                                   </linearGradient>
                              </defs>
                              <CartesianGrid vertical={false} stroke="currentColor" strokeOpacity={0.12} />
                              <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={16}
                                   tick={{ fontSize: 12, fill: "currentColor" }} />
                              <YAxis tickLine={false} axisLine={false} width={56}
                                   tick={{ fontSize: 12, fill: "currentColor" }}
                                   tickFormatter={(v: number) => compact(v, currency)} />
                              <Tooltip content={<ChartTooltip currency={currency} />}
                                   cursor={{ stroke: "currentColor", strokeOpacity: 0.2 }} />
                              <Area type="monotone" dataKey="billed" name="Billed" stroke={BILLED} strokeWidth={2} fill="url(#gBilled)" />
                              <Area type="monotone" dataKey="collected" name="Collected" stroke={COLLECTED} strokeWidth={2} fill="url(#gCollected)" />
                         </AreaChart>
                    </ResponsiveContainer>
               </div>
          </div>
     );
}