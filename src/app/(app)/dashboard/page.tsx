import type { Metadata } from "next";
import Link from "next/link";
import {
  Activity,
  AlertCircle,
  ArrowUpRight,
  CalendarClock,
  CircleDollarSign,
  Eye,
  LogIn,
  Pencil,
  Plus,
  Send,
  Trash2,
  Users,
  Wallet,
  Wrench,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";

import { RevenueChart } from "@/components/dashboard/revenue-chart";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import {
  CLIENT_STATUS_LABEL,
  CLIENT_STATUS_TONE,
} from "@/lib/constants";
import { getDashboardData } from "@/lib/queries";
import { getSettings } from "@/lib/settings";
import { cn, daysUntil, formatDate, formatMoney } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

const actionIcons = {
  create: Plus,
  update: Pencil,
  delete: Trash2,
  reveal: Eye,
  login: LogIn,
  export: ArrowUpRight,
  send: Send,
} as const;

export default async function DashboardPage() {
  const [data, settings] = await Promise.all([
    getDashboardData(),
    getSettings(),
  ]);
  const currency = settings.currency;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="A quick look at your clients, project value and what needs attention."
        actions={
          <>
            <Link
              href="/clients"
              className={buttonClass({ variant: "outline", size: "sm" })}
            >
              View clients
            </Link>
            <Link
              href="/clients?new=1"
              className={buttonClass({ variant: "default", size: "sm" })}
            >
              <Plus />
              Add client
            </Link>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Total clients"
          value={data.totalClients}
          icon={<Users />}
          tone="primary"
          secondary={{
            label: "Active clients",
            value: data.activeClients,
            tone: "success",
          }}
        />
        <StatCard
          label="Project value"
          value={formatMoney(data.totalProjectValue, currency)}
          hint="Across all services"
          icon={<Wallet />}
          tone="warning"
        />
        <StatCard
          label="Collected"
          value={formatMoney(data.collected, currency)}
          hint="Paid invoices + advance"
          icon={<CircleDollarSign />}
          tone="success"
          secondary={{
            label: "Outstanding",
            value: formatMoney(data.outstanding, currency),
            hint: "Still to collect",
            icon: <AlertCircle />,
            tone: data.outstanding > 0 ? "danger" : "default",
          }}
        />
        <StatCard
          label="Renewals due"
          value={data.renewals.length}
          hint="Next 45 days"
          icon={<CalendarClock />}
          tone={data.renewals.length > 0 ? "danger" : "default"}
        />
        <StatCard
          label="Services in use"
          value={data.serviceBreakdown.length}
          hint="Distinct services"
          icon={<Wrench />}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <CardTitle>Revenue</CardTitle>
                  <CardDescription>
                    Paid invoices over the last six months.
                  </CardDescription>
                </div>
                <Badge tone="primary">6 months</Badge>
              </div>
            </CardHeader>
            <CardContent>
              <RevenueChart data={data.revenueByMonth} currency={currency} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <CardTitle>Recent clients</CardTitle>
                  <CardDescription>
                    Your five most recently added clients.
                  </CardDescription>
                </div>
                <Link
                  href="/clients"
                  className="text-[12px] font-medium text-primary hover:underline"
                >
                  View all
                </Link>
              </div>
            </CardHeader>
            <CardContent className="px-0 pb-0">
              {data.recentClients.length === 0 ? (
                <EmptyState
                  icon={<Users />}
                  title="No clients yet"
                  description="Add your first client to see them here."
                  action={
                    <Link
                      href="/clients?new=1"
                      className={buttonClass({ size: "sm" })}
                    >
                      <Plus />
                      Add client
                    </Link>
                  }
                />
              ) : (
                <div className="divide-y divide-border">
                  {data.recentClients.map((client) => (
                    <Link
                      key={client.id}
                      href={`/clients/${client.id}`}
                      className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-surface-2/60"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium">
                          {client.name}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {client.email || "No email"}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge tone={CLIENT_STATUS_TONE[client.status]}>
                          {CLIENT_STATUS_LABEL[client.status]}
                        </Badge>
                        <ArrowUpRight className="size-3.5 text-muted-foreground" />
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Renewals &amp; due dates</CardTitle>
              <CardDescription>
                Domains, services and invoices coming up.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {data.renewals.length === 0 ? (
                <p className="py-6 text-center text-[12px] text-muted-foreground">
                  Nothing due in the next 45 days.
                </p>
              ) : (
                data.renewals.map((item) => {
                  const days = daysUntil(item.date);
                  return (
                    <Link
                      key={item.id}
                      href={`/clients/${item.clientId}?tab=platforms`}
                      className="flex items-start justify-between gap-3 rounded-lg border border-border p-2.5 transition-colors hover:bg-surface-2/70"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <Badge
                            tone={
                              item.kind === "Domain"
                                ? "info"
                                : item.kind === "Invoice"
                                  ? "warning"
                                  : "default"
                            }
                          >
                            {item.kind}
                          </Badge>
                          <p className="truncate text-[12px] font-medium">
                            {item.clientName}
                          </p>
                        </div>
                        <p className="mt-1 truncate text-[11px] text-muted-foreground">
                          {item.label}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-[11px] font-medium">
                          {formatDate(item.date)}
                        </p>
                        <p
                          className={cn(
                            "text-[10px]",
                            days !== null && days < 0
                              ? "text-danger"
                              : days !== null && days <= 7
                                ? "text-warning"
                                : "text-muted-foreground",
                          )}
                        >
                          {days === null
                            ? "—"
                            : days < 0
                              ? `${Math.abs(days)}d overdue`
                              : days === 0
                                ? "Today"
                                : `in ${days}d`}
                        </p>
                      </div>
                    </Link>
                  );
                })
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recent activity</CardTitle>
              <CardDescription>Latest changes in the workspace.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.recentActivity.length === 0 ? (
                <p className="py-6 text-center text-[12px] text-muted-foreground">
                  No activity yet.
                </p>
              ) : (
                data.recentActivity.map((log) => {
                  const Icon =
                    actionIcons[log.action as keyof typeof actionIcons] ??
                    Activity;
                  return (
                    <div key={log.id} className="flex items-start gap-2.5">
                      <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md bg-surface-2 text-muted-foreground">
                        <Icon className="size-3" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[12px] text-foreground">
                          {log.summary}
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          {formatDistanceToNow(new Date(log.createdAt), {
                            addSuffix: true,
                          })}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          {data.serviceBreakdown.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>Services</CardTitle>
                <CardDescription>What clients buy most.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {data.serviceBreakdown.map((service) => {
                  const max = Math.max(
                    ...data.serviceBreakdown.map((item) => item.count),
                    1,
                  );
                  return (
                    <div key={service.name} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[12px]">
                        <span className="truncate font-medium">
                          {service.name}
                        </span>
                        <span className="shrink-0 text-muted-foreground">
                          {service.count}
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-surface-2">
                        <div
                          className="h-full rounded-full bg-primary/70"
                          style={{ width: `${(service.count / max) * 100}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
