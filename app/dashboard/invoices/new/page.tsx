
//app/dashboard/invoices/new/page.tsx
import Link from "next/link";
import { prisma } from "@/app/lib/prisma";
import { requireTenant } from "@/app/lib/tenant";
import InvoiceForm from "@/app/components/invoices/InvoiceForm";

export default async function NewInvoicePage() {
     const { companyId } = await requireTenant();
     const clients = await prisma.client.findMany({
          where: { companyId },
          select: { id: true, name: true },
          orderBy: { name: "asc" },
     });

     return (
          <div className="space-y-4">
               <h2 className="text-2xl font-bold text-text-primary">New invoice</h2>
               {clients.length === 0 ? (
                    <p className="text-text-muted">
                         You need a client first.{" "}
                         <Link href="/dashboard/clients" className="text-accent underline">Add one</Link>.
                    </p>
               ) : (
                    <InvoiceForm clients={clients} />
               )}
          </div>
     );
}