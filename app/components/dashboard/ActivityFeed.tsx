
import Link from "next/link";

export type ActivityItem = {
     id: string;
     who: string;
     verb: string;
     invoiceId?: string;
     invoiceNumber?: string;
     detail?: string;
     at: Date;
};

function timeAgo(date: Date) {
     const s = Math.floor((Date.now() - date.getTime()) / 1000);
     if (s < 60) return "just now";
     const m = Math.floor(s / 60);
     if (m < 60) return `${m}m ago`;
     const h = Math.floor(m / 60);
     if (h < 24) return `${h}h ago`;
     const d = Math.floor(h / 24);
     if (d < 30) return `${d}d ago`;
     return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
}

export default function ActivityFeed({ items }: { items: ActivityItem[] }) {
     if (items.length === 0) {
          return <p className="text-sm text-text-muted">Activity will show up here as your team works.</p>;
     }

     return (
          <ul className="space-y-4">
               {items.map((item) => (
                    <li key={item.id} className="flex gap-3 text-sm">
                         <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-accent" />
                         <div className="min-w-0 flex-1">
                              <p className="text-text-body">
                                   <span className="font-medium text-text-primary">{item.who}</span> {item.verb}{" "}
                                   {item.invoiceId ? (
                                        <Link href={`/dashboard/invoices/${item.invoiceId}`} className="font-medium text-accent hover:underline">
                                             {item.invoiceNumber}
                                        </Link>
                                   ) : (
                                        item.invoiceNumber
                                   )}
                                   {item.detail && <span className="text-text-muted"> · {item.detail}</span>}
                              </p>
                              <p className="text-xs text-text-muted">{timeAgo(item.at)}</p>
                         </div>
                    </li>
               ))}
          </ul>
     );
}