
import Link from "next/link";
import type { ElementType } from "react";
import { ArrowDownRightIcon, ArrowUpRightIcon } from "@heroicons/react/24/outline";

const TONES = {
     default: "bg-accent-muted text-accent",
     success: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
     warning: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
     danger: "bg-red-500/10 text-red-600 dark:text-red-400",
};

type Props = {
     label: string;
     value: string;
     hint?: string;
     icon: ElementType;
     tone?: keyof typeof TONES;
     trend?: number | null; // % change versus last month
     href?: string;
};

export default function StatCard({ label, value, hint, icon: Icon, tone = "default", trend, href }: Props) {
     const body = (
          <>
               <div className="flex items-start justify-between">
                    <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${TONES[tone]}`}>
                         <Icon className="h-5 w-5" />
                    </div>
                    {trend !== undefined && trend !== null && (
                         <span
                              className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-semibold ${trend >= 0
                                        ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                                        : "bg-red-500/10 text-red-600 dark:text-red-400"
                                   }`}
                         >
                              {trend >= 0 ? <ArrowUpRightIcon className="h-3 w-3" /> : <ArrowDownRightIcon className="h-3 w-3" />}
                              {Math.abs(trend).toFixed(0)}%
                         </span>
                    )}
               </div>
               <p className="mt-4 text-sm text-text-muted">{label}</p>
               <p className="mt-1 text-2xl font-bold tracking-tight text-text-primary">{value}</p>
               {hint && <p className="mt-1 text-xs text-text-muted">{hint}</p>}
          </>
     );

     const cls = "rounded-xl border border-border-default bg-bg-card p-5";
     return href ? (
          <Link href={href} className={`${cls} block transition-colors hover:bg-bg-subtle`}>{body}</Link>
     ) : (
          <div className={cls}>{body}</div>
     );
}