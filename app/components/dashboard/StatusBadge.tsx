
const STYLES: Record<string, string> = {
     DRAFT: "bg-neutral-500/10 text-neutral-600 dark:text-neutral-300",
     PENDING: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
     SENT: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
     PAID: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
     OVERDUE: "bg-red-500/10 text-red-600 dark:text-red-400",
     CANCELLED: "bg-neutral-500/10 text-neutral-400 line-through",
};

export default function StatusBadge({ status }: { status: string }) {
     return (
          <span
               className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${STYLES[status] ?? STYLES.DRAFT
                    }`}
          >
               {status.charAt(0) + status.slice(1).toLowerCase()}
          </span>
     );
}