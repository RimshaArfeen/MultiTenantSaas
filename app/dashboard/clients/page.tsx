
//app/dashboard/clients/page.tsx
import { prisma } from "@/app/lib/prisma";
import { requireTenant } from "@/app/lib/tenant";
import NewClientForm from "@/app/components/clients/NewClientForm";
import DeleteClientButton from "@/app/components/clients/DeleteClientButton";

export default async function ClientsPage() {
  const { companyId } = await requireTenant();
  const clients = await prisma.client.findMany({
    where: { companyId },
    select: { id: true, name: true, email: true, phone: true },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold text-text-primary">Clients</h2>
      <NewClientForm />

      {clients.length === 0 ? (
        <p className="text-text-muted">No clients yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border-default bg-bg-card">
          <table className="w-full text-left text-sm">
            <thead className="bg-bg-subtle text-text-muted">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {clients.map((c) => (
                <tr key={c.id} className="border-t border-border-default">
                  <td className="px-4 py-3 text-text-primary">{c.name}</td>
                  <td className="px-4 py-3">{c.email}</td>
                  <td className="px-4 py-3">{c.phone ?? "-"}</td>
                  <td className="px-4 py-3 text-right">
                    <DeleteClientButton id={c.id} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}