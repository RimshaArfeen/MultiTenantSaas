
//app/components/invoices/InvoiceForm.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Client = { id: string; name: string };
type Item = { description: string; quantity: string; unitPrice: string };

const input =
     "w-full rounded-lg border border-border-default bg-bg-subtle px-3 py-2 text-sm";

export default function InvoiceForm({ clients }: { clients: Client[] }) {
     const router = useRouter();
     const [clientId, setClientId] = useState(clients[0]?.id ?? "");
     const [dueDate, setDueDate] = useState("");
     const [taxPercent, setTaxPercent] = useState("0");
     const [items, setItems] = useState<Item[]>([
          { description: "", quantity: "1", unitPrice: "" },
     ]);
     const [loading, setLoading] = useState(false);
     const [error, setError] = useState<string | null>(null);

     const updateItem = (i: number, patch: Partial<Item>) =>
          setItems((prev) => prev.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));

     const subtotal = items.reduce(
          (sum, it) => sum + (Number(it.quantity) || 0) * (parseFloat(it.unitPrice) || 0),
          0
     );
     const tax = subtotal * ((parseFloat(taxPercent) || 0) / 100);

     async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
          e.preventDefault();
          setLoading(true);
          setError(null);

          try {
               const res = await fetch("/api/invoices", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                         clientId,
                         dueDate, // "YYYY-MM-DD" from <input type="date">
                         taxRateBps: Math.round((parseFloat(taxPercent) || 0) * 100),
                         items: items.map((it) => ({
                              description: it.description,
                              quantity: parseInt(it.quantity, 10),
                              unitPriceMinor: Math.round((parseFloat(it.unitPrice) || 0) * 100),
                         })),
                    }),
               });
               const data = await res.json();
               if (!res.ok) throw new Error(data.error || "Failed to create invoice");

               router.push("/dashboard/invoices");
               router.refresh();
          } catch (err) {
               setError(err instanceof Error ? err.message : "Something went wrong");
               setLoading(false);
          }
     }

     return (
          <form onSubmit={onSubmit} className="space-y-4 rounded-xl border border-border-default bg-bg-card p-4">
               <div className="grid gap-3 sm:grid-cols-3">
                    <select value={clientId} onChange={(e) => setClientId(e.target.value)} required className={input}>
                         {clients.map((c) => (
                              <option key={c.id} value={c.id}>{c.name}</option>
                         ))}
                    </select>
                    <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} required className={input} />
                    <input type="number" min="0" max="100" step="0.01" value={taxPercent}
                         onChange={(e) => setTaxPercent(e.target.value)} placeholder="Tax %" className={input} />
               </div>

               <div className="space-y-2">
                    {items.map((it, i) => (
                         <div key={i} className="grid grid-cols-12 gap-2">
                              <input className={`${input} col-span-6`} placeholder="Description" required
                                   value={it.description} onChange={(e) => updateItem(i, { description: e.target.value })} />
                              <input className={`${input} col-span-2`} type="number" min="1" step="1" required
                                   value={it.quantity} onChange={(e) => updateItem(i, { quantity: e.target.value })} />
                              <input className={`${input} col-span-3`} type="number" min="0" step="0.01" placeholder="Unit price" required
                                   value={it.unitPrice} onChange={(e) => updateItem(i, { unitPrice: e.target.value })} />
                              <button type="button" disabled={items.length === 1}
                                   onClick={() => setItems((p) => p.filter((_, idx) => idx !== i))}
                                   className="col-span-1 text-red-600 disabled:opacity-30">✕</button>
                         </div>
                    ))}
                    <button type="button"
                         onClick={() => setItems((p) => [...p, { description: "", quantity: "1", unitPrice: "" }])}
                         className="text-sm font-medium text-accent">+ Add item</button>
               </div>

               <div className="text-right text-sm text-text-muted">
                    Subtotal {subtotal.toFixed(2)} · Tax {tax.toFixed(2)} ·{" "}
                    <span className="font-semibold text-text-primary">Total {(subtotal + tax).toFixed(2)}</span>
                    <p className="text-xs">Preview only. The server calculates the final amounts.</p>
               </div>

               {error && <p className="text-sm text-red-600">{error}</p>}
               <button disabled={loading}
                    className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-text-inverse disabled:opacity-50">
                    {loading ? "Creating..." : "Create invoice"}
               </button>
          </form>
     );
}