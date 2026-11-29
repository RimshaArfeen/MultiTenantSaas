
export default function DashboardLoading() {
     const block = "animate-pulse rounded-xl border border-border-default bg-bg-card";
     return (
          <div className="space-y-6">
               <div className="h-12 w-64 animate-pulse rounded-lg bg-bg-card" />
               <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    {Array.from({ length: 4 }).map((_, i) => (
                         <div key={i} className={`${block} h-36`} />
                    ))}
               </div>
               <div className="grid gap-6 lg:grid-cols-3">
                    <div className={`${block} h-96 lg:col-span-2`} />
                    <div className={`${block} h-96`} />
               </div>
          </div>
     );
}