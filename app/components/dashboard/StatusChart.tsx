
"use client";

import { Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

export type StatusSlice = { name: string; value: number; fill: string };

type TipProps = {
     active?: boolean;
     payload?: ReadonlyArray<{ name?: string | number; value?: number | string }>;
};

function SliceTooltip({ active, payload }: TipProps) {
     if (!active || !payload?.length) return null;
     return (
          <div className="rounded-lg border border-border-default bg-bg-card px-3 py-2 text-xs shadow-lg">
               <span className="text-text-muted">{payload[0].name}: </span>
               <span className="font-semibold text-text-primary">{payload[0].value}</span>
          </div>
     );
}

export default function StatusChart({ data }: { data: StatusSlice[] }) {
     const total = data.reduce((sum, d) => sum + d.value, 0);

     if (total === 0) {
          return (
               <div className="flex h-48 items-center justify-center text-sm text-text-muted">
                    No invoices yet.
               </div>
          );
     }

     const visible = data.filter((d) => d.value > 0);

     return (
          <div>
               <div className="relative mx-auto h-48 w-48">
                    <ResponsiveContainer width="100%" height="100%">
                         <PieChart>
                              <Pie data={visible} dataKey="value" nameKey="name" innerRadius={62} outerRadius={88}
                                   paddingAngle={visible.length > 1 ? 3 : 0} stroke="none" />
                              <Tooltip content={<SliceTooltip />} />
                         </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                         <span className="text-2xl font-bold text-text-primary">{total}</span>
                         <span className="text-xs text-text-muted">invoices</span>
                    </div>
               </div>

               <ul className="mt-5 space-y-2 text-sm">
                    {data.map((d) => (
                         <li key={d.name} className="flex items-center justify-between">
                              <span className="flex items-center gap-2 text-text-muted">
                                   <span className="h-2.5 w-2.5 rounded-full" style={{ background: d.fill }} />
                                   {d.name}
                              </span>
                              <span className="font-medium text-text-primary">{d.value}</span>
                         </li>
                    ))}
               </ul>
          </div>
     );
}