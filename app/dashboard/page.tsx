import Link from "next/link";
import { redirect } from "next/navigation";
import type { InvoiceStatus } from "@prisma/client";
import {
  BanknotesIcon,
  CheckCircleIcon,
  ClockIcon,
  ExclamationTriangleIcon,
  PlusIcon,
  UserGroupIcon,
} from "@heroicons/react/24/outline";
import ActivityFeed, { type ActivityItem } from "@/app/components/dashboard/ActivityFeed";
import RevenueChart from "@/app/components/dashboard/RevenueChart";
import StatCard from "@/app/components/dashboard/StatCard";
import StatusChart from "@/app/components/dashboard/StatusChart";
import StatusBadge from "../components/dashboard/StatusBadge";
import { formatDate, formatMoney } from "../lib/format";
import { effectiveStatus, OPEN_STATUSES } from "../lib/invoice-status";
import { prisma } from "@/app/lib/prisma";
import { AppError, requireTenant } from "@/app/lib/tenant";

const MONTHS = 12;
const DAY = 86_400_000;
const card = "rounded-xl border border-border-default bg-bg-card";

const VERBS: Record<string, string> = {
  "invoice.sent": "sent invoice",
  "invoice.cancelled": "cancelled invoice",
  "invoice.deleted": "deleted a draft invoice",
  "payment.recorded": "recorded a payment on",
};

// Send signed-out users to login and users without a company to setup
async function getTenant() {
  try {
    return await requireTenant();
  } catch (error) {
    if (error instanceof AppError) {
      redirect(error.status === 401 ? "/auth?mode=signin" : "/auth/setup");
    }
    throw error;
  }
}

export default async function DashboardPage() {
  const { companyId, userId } = await getTenant();
  const now = new Date();
  const rangeStart = new Date(now.getFullYear(), now.getMonth() - (MONTHS - 1), 1);
  const soon = new Date(now.getTime() + 7 * DAY);

  const [
    user, company, clientCount, invoiceCount, statusGroups, outstanding, overdue,
    collected, rangePayments, rangeInvoices, attention, recent, activity, topGroups,
  ] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { name: true } }),
    prisma.company.findUniqueOrThrow({ where: { id: companyId }, select: { name: true, currency: true } }),
    prisma.client.count({ where: { companyId } }),
    prisma.invoice.count({ where: { companyId } }),
    prisma.invoice.groupBy({ by: ["status"], where: { companyId }, _count: { _all: true } }),
    prisma.invoice.aggregate({
      where: { companyId, status: { in: OPEN_STATUSES } },
      _sum: { balanceDueMinor: true },
      _count: true,
    }),
    prisma.invoice.aggregate({
      where: { companyId, status: { in: OPEN_STATUSES }, dueDate: { lt: now } },
      _sum: { balanceDueMinor: true },
      _count: true,
    }),
    prisma.payment.aggregate({ where: { companyId }, _sum: { amountMinor: true } }),
    prisma.payment.findMany({
      where: { companyId, paidAt: { gte: rangeStart } },
      select: { amountMinor: true, paidAt: true },
      take: 5000,
    }),
    prisma.invoice.findMany({
      where: { companyId, status: { notIn: ["DRAFT", "CANCELLED"] }, issueDate: { gte: rangeStart } },
      select: { totalMinor: true, issueDate: true },
      take: 5000,
    }),
    prisma.invoice.findMany({
      where: { companyId, status: { in: OPEN_STATUSES }, dueDate: { lte: soon } },
      select: {
        id: true, invoiceNumber: true, dueDate: true, currency: true, balanceDueMinor: true,
        client: { select: { name: true } },
      },
      orderBy: { dueDate: "asc" },
      take: 5,
    }),
    prisma.invoice.findMany({
      where: { companyId },
      select: {
        id: true, invoiceNumber: true, status: true, dueDate: true, currency: true, totalMinor: true,
        client: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
    prisma.activityLog.findMany({
      where: { companyId },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    prisma.invoice.groupBy({
      by: ["clientId"],
      where: { companyId, status: { notIn: ["DRAFT", "CANCELLED"] } },
      _sum: { totalMinor: true },
      orderBy: { _sum: { totalMinor: "desc" } },
      take: 5,
    }),
  ]);

  // Second round: names for the top clients and the activity feed
  const invoiceIds = activity.filter((a) => a.entity === "Invoice").map((a) => a.entityId);
  const userIds = [...new Set(activity.map((a) => a.userId).filter((id): id is string => !!id))];
  const [topClientRows, activityInvoices, activityUsers] = await Promise.all([
    prisma.client.findMany({
      where: { companyId, id: { in: topGroups.map((g) => g.clientId) } },
      select: { id: true, name: true },
    }),
    prisma.invoice.findMany({
      where: { companyId, id: { in: invoiceIds } },
      select: { id: true, invoiceNumber: true },
    }),
    prisma.user.findMany({
      where: { companyId, id: { in: userIds } },
      select: { id: true, name: true, email: true },
    }),
  ]);

  const currency = company.currency;
  const money = (v: bigint | null | undefined) => formatMoney(v ?? BigInt(0), currency);

  // Billed and collected per month
  const keyOf = (d: Date) => `${d.getFullYear()}-${d.getMonth()}`;
  const buckets = Array.from({ length: MONTHS }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (MONTHS - 1) + i, 1);
    return {
      key: keyOf(d),
      label: d.toLocaleString("en-US", { month: "short", year: "2-digit" }),
      billed: 0,
      collected: 0,
    };
  });
  const byKey = new Map(buckets.map((b) => [b.key, b]));
  for (const p of rangePayments) {
    const b = byKey.get(keyOf(p.paidAt));
    if (b) b.collected += Number(p.amountMinor) / 100;
  }
  for (const inv of rangeInvoices) {
    const b = byKey.get(keyOf(inv.issueDate));
    if (b) b.billed += Number(inv.totalMinor) / 100;
  }

  const thisMonth = buckets[MONTHS - 1].collected;
  const lastMonth = buckets[MONTHS - 2].collected;
  const trend = lastMonth > 0 ? ((thisMonth - lastMonth) / lastMonth) * 100 : null;

  // Status donut
  const count = (s: InvoiceStatus) => statusGroups.find((g) => g.status === s)?._count._all ?? 0;
  const statusData = [
    { name: "Paid", value: count("PAID"), fill: "#10b981" },
    { name: "Awaiting payment", value: Math.max(outstanding._count - overdue._count, 0), fill: "#3b82f6" },
    { name: "Overdue", value: overdue._count, fill: "#ef4444" },
    { name: "Draft", value: count("DRAFT"), fill: "#94a3b8" },
    { name: "Cancelled", value: count("CANCELLED"), fill: "#cbd5e1" },
  ];

  // Top clients
  const clientName = new Map(topClientRows.map((c) => [c.id, c.name]));
  const topClients = topGroups.map((g) => ({
    id: g.clientId,
    name: clientName.get(g.clientId) ?? "Unknown client",
    total: Number(g._sum.totalMinor ?? 0),
  }));
  const topMax = Math.max(...topClients.map((c) => c.total), 1);

  // Activity feed
  const invoiceNumber = new Map(activityInvoices.map((i) => [i.id, i.invoiceNumber]));
  const userName = new Map(activityUsers.map((u) => [u.id, u.name || u.email]));
  const feed: ActivityItem[] = activity.map((a) => {
    const meta = a.meta as { amountMinor?: string } | null;
    const number = invoiceNumber.get(a.entityId);
    return {
      id: a.id,
      who: (a.userId && userName.get(a.userId)) || "Someone",
      verb: VERBS[a.action] ?? a.action,
      invoiceId: number ? a.entityId : undefined,
      invoiceNumber: number ?? (a.action === "invoice.deleted" ? "" : "an invoice"),
      detail: meta?.amountMinor ? money(BigInt(meta.amountMinor)) : undefined,
      at: a.createdAt,
    };
  });

  // Getting started checklist
  const sentOrBeyond = invoiceCount - count("DRAFT") > 0;
  const hasPayment = (collected._sum.amountMinor ?? BigInt(0)) > BigInt(0);
  const steps = [
    { label: "Add your first client", done: clientCount > 0, href: "/dashboard/clients" },
    { label: "Create an invoice", done: invoiceCount > 0, href: "/dashboard/invoices/new" },
    { label: "Send it to your client", done: sentOrBeyond, href: "/dashboard/invoices" },
    { label: "Record a payment", done: hasPayment, href: "/dashboard/invoices" },
  ];
  const doneCount = steps.filter((s) => s.done).length;

  const firstName = user?.name?.split(" ")[0] ?? "there";
  const dueText = (due: Date) => {
    const days = Math.ceil((due.getTime() - now.getTime()) / DAY);
    if (days < 0) return `${Math.abs(days)} day${Math.abs(days) === 1 ? "" : "s"} overdue`;
    if (days === 0) return "Due today";
    return `Due in ${days} day${days === 1 ? "" : "s"}`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-text-primary">Welcome back, {firstName}</h2>
          <p className="text-sm text-text-muted">Here is how {company.name} is doing.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/dashboard/clients"
            className="rounded-lg border border-border-default px-4 py-2 text-sm font-medium text-text-body transition-colors hover:bg-bg-subtle">
            Add client
          </Link>
          <Link href="/dashboard/invoices/new"
            className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-text-inverse">
            <PlusIcon className="h-4 w-4" /> New invoice
          </Link>
        </div>
      </div>

      {/* Getting started */}
      {doneCount < steps.length && (
        <section className={`${card} p-5`}>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-semibold text-text-primary">Get started</h3>
            <span className="text-xs text-text-muted">{doneCount} of {steps.length} done</span>
          </div>
          <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-bg-subtle">
            <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${(doneCount / steps.length) * 100}%` }} />
          </div>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((s) => (
              <li key={s.label}>
                <Link href={s.href}
                  className="flex items-center gap-2 rounded-lg border border-border-default px-3 py-2 text-sm transition-colors hover:bg-bg-subtle">
                  <CheckCircleIcon className={`h-5 w-5 shrink-0 ${s.done ? "text-emerald-500" : "text-text-muted"}`} />
                  <span className={s.done ? "text-text-muted line-through" : "text-text-primary"}>{s.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* KPI cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Collected this month" value={formatMoney(thisMonth * 100, currency)}
          hint={`All time ${money(collected._sum.amountMinor)}`}
          icon={BanknotesIcon} tone="success" trend={trend} />
        <StatCard label="Outstanding" value={money(outstanding._sum.balanceDueMinor)}
          hint={`${outstanding._count} open invoice${outstanding._count === 1 ? "" : "s"}`}
          icon={ClockIcon} tone="warning" href="/dashboard/invoices?status=SENT" />
        <StatCard label="Overdue" value={money(overdue._sum.balanceDueMinor)}
          hint={`${overdue._count} invoice${overdue._count === 1 ? "" : "s"} past due`}
          icon={ExclamationTriangleIcon} tone={overdue._count > 0 ? "danger" : "default"}
          href="/dashboard/invoices?status=OVERDUE" />
        <StatCard label="Clients" value={String(clientCount)}
          hint={`${count("DRAFT")} draft invoice${count("DRAFT") === 1 ? "" : "s"}`}
          icon={UserGroupIcon} href="/dashboard/clients" />
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-3">
        <section className={`${card} p-5 lg:col-span-2`}>
          <div className="mb-4">
            <h3 className="font-semibold text-text-primary">Revenue</h3>
            <p className="text-xs text-text-muted">Billed and collected, last {MONTHS} months</p>
          </div>
          <RevenueChart data={buckets.map(({ label, billed, collected }) => ({ label, billed, collected }))} currency={currency} />
        </section>

        <section className={`${card} p-5`}>
          <h3 className="mb-4 font-semibold text-text-primary">Invoice status</h3>
          <StatusChart data={statusData} />
        </section>
      </div>

      {/* Recent invoices + needs attention */}
      <div className="grid gap-6 lg:grid-cols-3">
        <section className={`${card} p-5 lg:col-span-2`}>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-semibold text-text-primary">Recent invoices</h3>
            <Link href="/dashboard/invoices" className="text-sm text-accent hover:underline">View all</Link>
          </div>
          {recent.length === 0 ? (
            <p className="text-sm text-text-muted">
              No invoices yet.{" "}
              <Link href="/dashboard/invoices/new" className="text-accent underline">Create your first one</Link>.
            </p>
          ) : (
            <ul className="divide-y divide-border-default text-sm">
              {recent.map((inv) => (
                <li key={inv.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <Link href={`/dashboard/invoices/${inv.id}`} className="font-medium text-text-primary hover:underline">
                      {inv.invoiceNumber}
                    </Link>
                    <p className="truncate text-text-muted">{inv.client.name} · due {formatDate(inv.dueDate)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusBadge status={effectiveStatus(inv.status, inv.dueDate)} />
                    <span className="w-24 text-right font-medium text-text-primary">
                      {formatMoney(inv.totalMinor, inv.currency)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={`${card} p-5`}>
          <h3 className="mb-3 font-semibold text-text-primary">Needs attention</h3>
          {attention.length === 0 ? (
            <p className="text-sm text-text-muted">Nothing is overdue or due this week.</p>
          ) : (
            <ul className="divide-y divide-border-default text-sm">
              {attention.map((inv) => {
                const late = inv.dueDate < now;
                return (
                  <li key={inv.id} className="py-3">
                    <div className="flex items-center justify-between gap-2">
                      <Link href={`/dashboard/invoices/${inv.id}`} className="font-medium text-text-primary hover:underline">
                        {inv.invoiceNumber}
                      </Link>
                      <span className="font-medium text-text-primary">{formatMoney(inv.balanceDueMinor, inv.currency)}</span>
                    </div>
                    <p className="truncate text-text-muted">{inv.client.name}</p>
                    <p className={`text-xs font-medium ${late ? "text-red-600 dark:text-red-400" : "text-amber-600 dark:text-amber-400"}`}>
                      {dueText(inv.dueDate)}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Top clients + activity */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className={`${card} p-5`}>
          <h3 className="mb-4 font-semibold text-text-primary">Top clients</h3>
          {topClients.length === 0 ? (
            <p className="text-sm text-text-muted">Your biggest clients will appear here once you send invoices.</p>
          ) : (
            <ul className="space-y-4">
              {topClients.map((c) => (
                <li key={c.id}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="truncate font-medium text-text-primary">{c.name}</span>
                    <span className="text-text-muted">{formatMoney(c.total, currency)}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-bg-subtle">
                    <div className="h-full rounded-full bg-accent" style={{ width: `${(c.total / topMax) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={`${card} p-5`}>
          <h3 className="mb-4 font-semibold text-text-primary">Recent activity</h3>
          <ActivityFeed items={feed} />
        </section>
      </div>
    </div>
  );
}