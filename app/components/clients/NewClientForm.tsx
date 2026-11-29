
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const input =
     "w-full rounded-lg border border-border-default bg-bg-subtle px-3 py-2 text-sm";

export default function NewClientForm() {
     const router = useRouter();
     const [loading, setLoading] = useState(false);
     const [error, setError] = useState<string | null>(null);

     async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
          e.preventDefault();
          const form = e.currentTarget; // save it: currentTarget is null after an await
          setLoading(true);
          setError(null);

          // Drop empty optional fields so Zod doesn't get ""
          const body = Object.fromEntries(
               [...new FormData(form).entries()].filter(([, v]) => String(v).trim() !== "")
          );

          try {
               const res = await fetch("/api/clients", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(body),
               });
               const data = await res.json();
               if (!res.ok) throw new Error(data.error || "Failed to create client");

               form.reset();
               router.refresh(); // re-runs the server component and shows the new row
          } catch (err) {
               setError(err instanceof Error ? err.message : "Something went wrong");
          } finally {
               setLoading(false);
          }
     }

     return (
          <form
               onSubmit={onSubmit}
               className="grid gap-3 rounded-xl border border-border-default bg-bg-card p-4 sm:grid-cols-2"
          >
               <input name="name" placeholder="Client name *" required className={input} />
               <input name="email" type="email" placeholder="Email *" required className={input} />
               <input name="phone" placeholder="Phone" className={input} />
               <input name="address" placeholder="Address" className={input} />
               <textarea name="notes" placeholder="Notes" className={`${input} sm:col-span-2`} />
               {error && <p className="text-sm text-red-600 sm:col-span-2">{error}</p>}
               <button
                    disabled={loading}
                    className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-text-inverse disabled:opacity-50 sm:col-span-2"
               >
                    {loading ? "Saving..." : "Add client"}
               </button>
          </form>
     );
}