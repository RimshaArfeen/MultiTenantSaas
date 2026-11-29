
"use client";

export default function DashboardError({
     error,
     reset,
}: {
     error: Error & { digest?: string };
     reset: () => void;
}) {
     return (
          <div className="mx-auto max-w-md rounded-xl border border-border-default bg-bg-card p-8 text-center">
               <h2 className="text-lg font-semibold text-text-primary">Something went wrong</h2>
               <p className="mt-2 text-sm text-text-muted">
                    {error.message || "We could not load this page."}
               </p>
               <button onClick={reset}
                    className="mt-4 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-text-inverse">
                    Try again
               </button>
          </div>
     );
}