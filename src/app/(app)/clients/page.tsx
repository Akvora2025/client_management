import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowUp,
  CheckCircle2,
  Coins,
  Download,
  Plus,
  UserCheck,
  Users,
} from "lucide-react";

import { ClientsCollapsibleHeader } from "@/components/clients/clients-collapsible-header";
import { ClientsFilters } from "@/components/clients/clients-filters";
import { ClientsTable } from "@/components/clients/clients-table";
import { buttonClass } from "@/components/ui/button";
import type { ClientRowView } from "@/lib/client-types";
import { listClients, listServiceOptions } from "@/lib/queries";
import { getSettings } from "@/lib/settings";
import { cn, formatMoney } from "@/lib/utils";

export const metadata: Metadata = { title: "Clients" };
export const dynamic = "force-dynamic";

function monthTrend(currentCount: number, previousCount: number): {
  label: string;
  positive: boolean;
} {
  if (previousCount <= 0) {
    if (currentCount <= 0) return { label: "0% vs last month", positive: true };
    return { label: `+${currentCount} this month`, positive: true };
  }
  const pct = Math.round(((currentCount - previousCount) / previousCount) * 100);
  return {
    label: `${pct >= 0 ? "+" : ""}${pct}% vs last month`,
    positive: pct >= 0,
  };
}

export default async function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const [allClients, services, settings] = await Promise.all([
    listClients(),
    listServiceOptions(),
    getSettings(),
  ]);

  const q = typeof params.q === "string" ? params.q : "";
  const status = typeof params.status === "string" ? params.status : "";
  const payment = typeof params.payment === "string" ? params.payment : "";
  const service = typeof params.service === "string" ? params.service : "";
  const tag = typeof params.tag === "string" ? params.tag : "";
  const initialNew = params.new === "1";

  const rows: ClientRowView[] = allClients.map((client) => {
    const total = client.clientServices.reduce(
      (sum, item) => sum + Number(item.price),
      0,
    );
    const collected = client.invoices.reduce(
      (sum, invoice) =>
        invoice.kind === "invoice"
          ? sum +
            (invoice.status === "paid" ? Number(invoice.amount) || 0 : 0) +
            (Number(invoice.advancePaid) || 0)
          : sum,
      0,
    );

    return {
      id: client.id,
      name: client.name,
      phone: client.phone,
      email: client.email,
      location: client.location,
      notes: client.notes,
      status: client.status,
      tags: client.tags,
      services: client.clientServices.map((item) => ({
        id: item.id,
        serviceId: item.serviceId,
        serviceName: item.service.name,
        price: item.price,
        status: item.status,
        expiresOn: item.expiresOn,
      })),
      total,
      collected,
      outstanding: Math.max(0, total - collected),
      createdAt: client.createdAt.toISOString(),
    };
  });

  // KPI summary metrics across all clients
  const totalClients = rows.length;
  const activeClients = rows.filter((r) => r.status === "active").length;
  const completedClients = rows.filter((r) => r.status === "completed").length;
  const totalProjectValue = rows.reduce((sum, r) => sum + r.total, 0);

  const now = new Date();
  const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);

  const inThisMonth = (iso: string) => new Date(iso) >= startOfThisMonth;
  const inLastMonth = (iso: string) => {
    const d = new Date(iso);
    return d >= startOfLastMonth && d < startOfThisMonth;
  };

  const totalTrend = monthTrend(
    rows.filter((r) => inThisMonth(r.createdAt)).length,
    rows.filter((r) => inLastMonth(r.createdAt)).length,
  );
  const activeTrend = monthTrend(
    rows.filter((r) => r.status === "active" && inThisMonth(r.createdAt)).length,
    rows.filter((r) => r.status === "active" && inLastMonth(r.createdAt)).length,
  );
  const completedTrend = monthTrend(
    rows.filter((r) => r.status === "completed" && inThisMonth(r.createdAt)).length,
    rows.filter((r) => r.status === "completed" && inLastMonth(r.createdAt)).length,
  );
  const valueTrend = monthTrend(
    rows.filter((r) => inThisMonth(r.createdAt)).reduce((s, r) => s + r.total, 0),
    rows.filter((r) => inLastMonth(r.createdAt)).reduce((s, r) => s + r.total, 0),
  );

  const tags = [
    ...new Set(rows.flatMap((row) => row.tags)),
  ].sort((a, b) => a.localeCompare(b));

  const filtered = rows.filter((row) => {
    if (status && row.status !== status) return false;
    if (payment === "paid" && row.outstanding > 0) return false;
    if (payment === "unpaid" && row.outstanding <= 0) return false;
    if (
      service &&
      !row.services.some((item) => item.serviceId === service)
    ) {
      return false;
    }
    if (
      tag &&
      !row.tags.some((item) => item.toLowerCase() === tag.toLowerCase())
    ) {
      return false;
    }
    if (q) {
      const haystack = [
        row.name,
        row.phone,
        row.email,
        row.location,
        ...row.services.map((item) => item.serviceName),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(q.toLowerCase())) return false;
    }
    return true;
  });

  const kpis = [
    {
      label: "Total Clients",
      value: totalClients,
      trend: totalTrend.label,
      icon: <Users className="size-4" />,
      cardTint:
        "border-primary/20 bg-gradient-to-br from-primary-soft/60 via-surface to-surface",
      iconTint: "bg-primary-soft text-primary",
      pillTint: "bg-success-soft text-success",
    },
    {
      label: "Active Clients",
      value: activeClients,
      trend: activeTrend.label,
      icon: <UserCheck className="size-4" />,
      cardTint:
        "border-success/20 bg-gradient-to-br from-success-soft/50 via-surface to-surface",
      iconTint: "bg-success-soft text-success",
      pillTint: "bg-success-soft text-success",
    },
    {
      label: "Completed Projects",
      value: completedClients,
      trend: completedTrend.label,
      icon: <CheckCircle2 className="size-4" />,
      cardTint:
        "border-info/20 bg-gradient-to-br from-info-soft/50 via-surface to-surface",
      iconTint: "bg-info-soft text-info",
      pillTint: "bg-success-soft text-success",
    },
    {
      label: "Total Project Value",
      value: formatMoney(totalProjectValue, settings.currency),
      trend: valueTrend.label,
      icon: <Coins className="size-4" />,
      cardTint:
        "border-warning/20 bg-gradient-to-br from-warning-soft/50 via-surface to-surface",
      iconTint: "bg-warning-soft text-warning",
      valueTint: "text-warning",
      pillTint: "bg-warning-soft text-warning",
    },
  ];

  return (
    <div className="space-y-4">
      {/* Collapsible Breadcrumb + Header + 4 KPI Summary Cards */}
      <ClientsCollapsibleHeader>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary-soft text-primary">
              <Users className="size-5" />
            </span>
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                Clients
              </h1>
              <p className="text-[13px] text-muted-foreground">
                Manage your clients, their services, payments and project progress.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/api/export/clients"
              className={buttonClass({
                variant: "outline",
                size: "sm",
                className: "h-9 rounded-xl px-3.5",
              })}
            >
              <Download />
              Export CSV
            </a>
            <Link
              href="/clients?new=1"
              className={buttonClass({
                variant: "default",
                size: "sm",
                className: "h-9 rounded-xl px-3.5",
              })}
            >
              <Plus />
              Add Client
            </Link>
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {kpis.map((kpi) => (
            <div
              key={kpi.label}
              className={cn(
                "rounded-xl border p-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)]",
                kpi.cardTint,
              )}
            >
              <div className="flex items-start gap-2.5">
                <span
                  className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-lg",
                    kpi.iconTint,
                  )}
                >
                  {kpi.icon}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px] font-medium text-muted-foreground">
                    {kpi.label}
                  </p>
                  <p
                    className={cn(
                      "mt-0.5 truncate text-lg font-semibold tracking-tight xl:text-xl",
                      "valueTint" in kpi && kpi.valueTint
                        ? kpi.valueTint
                        : "text-foreground",
                    )}
                  >
                    {kpi.value}
                  </p>
                  <div className="mt-1.5 flex items-center gap-1 text-[10px]">
                    <span
                      className={cn(
                        "inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold",
                        kpi.pillTint,
                      )}
                    >
                      <ArrowUp className="size-2.5" />
                      {kpi.trend.split(" ")[0]}
                    </span>
                    <span className="truncate text-muted-foreground">
                      {kpi.trend.split(" ").slice(1).join(" ")}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </ClientsCollapsibleHeader>

      {/* Filter & Search Bar */}
      <ClientsFilters
        q={q}
        status={status}
        payment={payment}
        service={service}
        tag={tag}
        tags={tags}
        services={services}
      />

      {/* Clients Table */}
      <ClientsTable
        key={`${initialNew ? "create" : "list"}-${q}-${status}-${payment}-${service}-${tag}`}
        clients={filtered}
        services={services}
        currency={settings.currency}
        initialNew={initialNew}
      />
    </div>
  );
}
