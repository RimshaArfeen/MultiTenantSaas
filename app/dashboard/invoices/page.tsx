// app/dashboard/invoices/page.tsx  (server component: real data)
import { prisma } from "@/app/lib/prisma";
import { requireTenant } from "@/app/lib/tenant";
import Link from "next/link";
// All six currencies in the schema use 2 decimal places
const formatMoney = (minor: bigint, currency: string) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency }).format(
    Number(minor) / 100
  );

export default async function InvoicesPage() {
  const { companyId } = await requireTenant();
  const invoices = await prisma.invoice.findMany({
    where: { companyId },
    select: {
      id: true,
      invoiceNumber: true,
      status: true,
      currency: true,
      totalMinor: true,
      dueDate: true,
      client: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold text-text-primary">Invoices</h2>

      {invoices.length === 0 ? (
        <p className="text-text-muted">No invoices yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border-default bg-bg-card">
          <table className="w-full text-left text-sm">
            <thead className="bg-bg-subtle text-text-muted">
              <tr>
                <th className="px-4 py-3">Number</th>
                <th className="px-4 py-3">Client</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Due date</th>
                <th className="px-4 py-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((invoice) => (
                <tr key={invoice.id} className="border-t border-border-default">
                  <td className="px-4 py-3 text-text-primary">
                    {invoice.invoiceNumber}
                  </td>
                  <td className="px-4 py-3">{invoice.client.name}</td>
                  <td className="px-4 py-3">{invoice.status}</td>
                  <td className="px-4 py-3">
                    {invoice.dueDate.toISOString().slice(0, 10)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {formatMoney(invoice.totalMinor, invoice.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-text-primary">Invoices</h2>
        <Link href="/dashboard/invoices/new"
          className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-text-inverse">
          New invoice
        </Link>
      </div>
    </div>
  );
}
