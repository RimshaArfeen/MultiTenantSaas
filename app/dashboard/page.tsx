// app/dashboard/page.tsx
import HomeView from "../components/dashboard/HomeView";

export default function DashboardPage() {
  return (
    <div className="space-y-4">
      <p className="rounded-lg border border-border-default bg-bg-surface px-4 py-2 text-sm text-text-muted">
        The numbers on this page are sample data. Clients and Invoices show real data.
      </p>
      <HomeView />
    </div>
  );
}
