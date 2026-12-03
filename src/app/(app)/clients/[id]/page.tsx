import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  CalendarClock,
  CircleDollarSign,
  ExternalLink,
  Globe,
  KeyRound,
  Link2,
  Mail,
  MapPin,
  Phone,
  Receipt,
  Wallet,
} from "lucide-react";

import { ClientHeaderActions } from "@/components/clients/client-header-actions";
import { ContactsSection } from "@/components/clients/contacts-section";
import { CredentialsSection } from "@/components/clients/credentials-section";
import { NotesSection } from "@/components/clients/notes-section";
import { PaymentsSection } from "@/components/clients/payments-section";
import { PlatformsSection } from "@/components/clients/platforms-section";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs } from "@/components/ui/tabs";
import type {
  ClientFormValues,
  ContactView,
  CredentialView,
  InvoiceView,
  NoteView,
  ProjectLinkView,
} from "@/lib/client-types";
import {
  CLIENT_STATUS_LABEL,
  CLIENT_STATUS_TONE,
  LINK_TYPE_LABEL,
  SERVICE_STATUS_LABEL,
  SERVICE_STATUS_TONE,
} from "@/lib/constants";
import {
  collectedTotal,
  outstandingTotal,
  paidServiceMap,
} from "@/lib/invoice-payments";
import { getClientDetail, listServiceOptions } from "@/lib/queries";
import { getSettings } from "@/lib/settings";
import {
  cn,
  daysUntil,
  displayUrl,
  formatDate,
  formatDateTime,
  formatMoney,
  toNumber,
  todayISO,
} from "@/lib/utils";

export const dynamic = "force-dynamic";

const tabIds = ["overview", "platforms", "credentials", "payments", "notes"];

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const client = await getClientDetail(id);
  return { title: client?.name ?? "Client" };
}

export default async function ClientDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const client = await getClientDetail(id);
  if (!client) notFound();

  const [services, settings] = await Promise.all([
    listServiceOptions(),
    getSettings(),
  ]);
  const currency = settings.currency;

  const tabParam = typeof query.tab === "string" ? query.tab : "overview";
  const activeTab = tabIds.includes(tabParam) ? tabParam : "overview";

  const formValues: ClientFormValues = {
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
  };

  const contacts: ContactView[] = client.contacts.map((contact) => ({
    id: contact.id,
    name: contact.name,
    role: contact.role,
    phone: contact.phone,
    email: contact.email,
    isPrimary: contact.isPrimary,
  }));

  const links: ProjectLinkView[] = client.projectLinks.map((link) => ({
    id: link.id,
    type: link.type,
    platform: link.platform,
    label: link.label,
    url: link.url,
    notes: link.notes,
    expiresOn: link.expiresOn,
  }));

  const credentials: CredentialView[] = client.credentials.map((credential) => ({
    id: credential.id,
    platform: credential.platform,
    loginEmail: credential.loginEmail,
    username: credential.username,
    url: credential.url,
    notes: credential.notes,
    lastRotatedAt: credential.lastRotatedAt
      ? credential.lastRotatedAt.toISOString()
      : null,
  }));

  const invoices: InvoiceView[] = client.invoices.map((invoice) => ({
    id: invoice.id,
    kind: invoice.kind,
    amount: invoice.amount,
    advancePaid: invoice.advancePaid,
    pendingAmount: invoice.pendingAmount,
    currency: invoice.currency,
    status: invoice.status,
    items: (invoice.items ?? []).map((item) => ({
      serviceId: item.serviceId,
      name: item.name,
      price: item.price,
    })),
    dueDate: invoice.dueDate,
    paidOn: invoice.paidOn,
    method: invoice.method,
    reference: invoice.reference,
    notes: invoice.notes,
    createdAt: invoice.createdAt.toISOString(),
    sentAt: invoice.sentAt ? invoice.sentAt.toISOString() : null,
    sentTo: invoice.sentTo,
  }));

  const notes: NoteView[] = client.timeline.map((note) => ({
    id: note.id,
    type: note.type,
    title: note.title,
    body: note.body,
    occurredAt: note.occurredAt.toISOString(),
  }));

  const total = client.clientServices.reduce(
    (sum, item) => sum + toNumber(item.price),
    0,
  );
  const collected = collectedTotal(invoices);
  const outstanding = outstandingTotal(invoices, total);
  const paidServices = paidServiceMap(invoices);
  const paidServiceAmount = formValues.services.reduce(
    (sum, service) =>
      sum + (paidServices.has(service.serviceId) ? toNumber(service.price) : 0),
    0,
  );

  const nextRenewal = [...links, ...formValues.services]
    .filter((item) => item.expiresOn)
    .sort((a, b) => String(a.expiresOn).localeCompare(String(b.expiresOn)))[0];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3.5">
          <Avatar name={client.name} size="lg" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-xl font-semibold tracking-tight">
                {client.name}
              </h1>
              <Badge tone={CLIENT_STATUS_TONE[client.status]}>
                {CLIENT_STATUS_LABEL[client.status]}
              </Badge>
            </div>
            {client.email ? (
              <a
                href={`mailto:${client.email}`}
                className="mt-1 inline-flex items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground"
              >
                <Mail className="size-3.5" />
                {client.email}
              </a>
            ) : (
              <p className="mt-1 text-[13px] text-muted-foreground">
                No email on file
              </p>
            )}
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-muted-foreground">
              {client.phone ? (
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="size-3.5" />
                  {client.phone}
                </span>
              ) : null}
              {client.location ? (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="size-3.5" />
                  {client.location}
                </span>
              ) : null}
              <span className="inline-flex items-center gap-1.5">
                <CalendarClock className="size-3.5" />
                Client since {formatDate(client.createdAt)}
              </span>
            </div>
            {client.tags.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1">
                {client.tags.map((tag) => (
                  <Badge key={tag} tone="neutral">
                    #{tag}
                  </Badge>
                ))}
              </div>
            ) : null}
          </div>
        </div>

        <ClientHeaderActions
          client={formValues}
          services={services}
          currency={currency}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryTile
          label="Project value"
          value={formatMoney(total, currency)}
          hint={`${formValues.services.length} service${
            formValues.services.length === 1 ? "" : "s"
          }`}
          icon={<Wallet />}
          tone="warning"
        />
        <SummaryTile
          label="Collected"
          value={formatMoney(collected, currency)}
          hint="Paid invoices + advance"
          icon={<CircleDollarSign />}
          tone="success"
        />
        <SummaryTile
          label="Outstanding"
          value={formatMoney(outstanding, currency)}
          hint="Still to collect"
          icon={<Receipt />}
          tone={outstanding > 0 ? "danger" : "default"}
        />
        <SummaryTile
          label="Next renewal"
          value={nextRenewal?.expiresOn ? formatDate(nextRenewal.expiresOn) : "—"}
          hint={
            nextRenewal?.expiresOn
              ? (() => {
                  const days = daysUntil(nextRenewal.expiresOn);
                  if (days === null) return "Scheduled";
                  if (days < 0) return `${Math.abs(days)} days overdue`;
                  if (days === 0) return "Due today";
                  return `in ${days} days`;
                })()
              : "Nothing scheduled"
          }
          icon={<CalendarClock />}
        />
      </div>

      <Tabs
        tabs={[
          { id: "overview", label: "Overview" },
          { id: "platforms", label: "Platforms", count: links.length },
          {
            id: "credentials",
            label: "Credentials",
            count: credentials.length,
          },
          { id: "payments", label: "Payments", count: invoices.length },
          { id: "notes", label: "Notes", count: notes.length },
        ]}
        active={activeTab}
        basePath={`/clients/${client.id}`}
      />

      {activeTab === "overview" ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <CardTitle>Services &amp; pricing</CardTitle>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Paid{" "}
                      <span className="font-medium text-success">
                        {formatMoney(paidServiceAmount, currency)}
                      </span>{" "}
                      · Unpaid{" "}
                      <span className="font-medium text-danger">
                        {formatMoney(total - paidServiceAmount, currency)}
                      </span>
                    </p>
                  </div>
                  <Badge tone="primary">{formatMoney(total, currency)}</Badge>
                </div>
              </CardHeader>
              <CardContent className="px-0 pb-0">
                {formValues.services.length === 0 ? (
                  <p className="px-5 pb-5 text-[12px] text-muted-foreground">
                    No services added yet. Use Edit to add services and prices.
                  </p>
                ) : (
                  <div className="divide-y divide-border">
                    {formValues.services.map((service) => {
                      const days = daysUntil(service.expiresOn);
                      const paidInfo = paidServices.get(service.serviceId);
                      return (
                        <div
                          key={service.id}
                          className={cn(
                            "flex items-center justify-between gap-3 px-5 py-3",
                            paidInfo && "bg-success-soft/25",
                          )}
                        >
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-medium">
                              {service.serviceName}
                            </p>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              <Badge
                                tone={SERVICE_STATUS_TONE[service.status]}
                              >
                                {SERVICE_STATUS_LABEL[service.status]}
                              </Badge>
                              <Badge tone={paidInfo ? "success" : "danger"}>
                                {paidInfo ? "Paid" : "Unpaid"}
                              </Badge>
                              {paidInfo?.paidOn ? (
                                <span className="text-[11px] text-muted-foreground">
                                  Paid {formatDate(paidInfo.paidOn)}
                                </span>
                              ) : null}
                              {service.expiresOn ? (
                                <span
                                  className={cn(
                                    "text-[11px]",
                                    days !== null && days < 0
                                      ? "text-danger"
                                      : days !== null && days <= 30
                                        ? "text-warning"
                                        : "text-muted-foreground",
                                  )}
                                >
                                  {days !== null && days < 0
                                    ? `Expired ${formatDate(service.expiresOn)}`
                                    : `Renews ${formatDate(service.expiresOn)}`}
                                </span>
                              ) : null}
                            </div>
                          </div>
                          <div className="shrink-0 text-right">
                            <p
                              className={cn(
                                "text-[13px] font-semibold",
                                paidInfo ? "text-success" : "text-danger",
                              )}
                            >
                              {formatMoney(service.price, currency)}
                            </p>
                            <p className="text-[10px] text-muted-foreground">
                              {paidInfo ? "Paid" : "Still due"}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                    <div className="flex items-center justify-between gap-3 bg-surface-2/40 px-5 py-3">
                      <p className="text-[12px] font-medium text-muted-foreground">
                        Project total
                      </p>
                      <p className="text-[13px] font-semibold">
                        {formatMoney(total, currency)}
                      </p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-3">
                  <CardTitle>Platforms</CardTitle>
                  <Link
                    href={`/clients/${client.id}?tab=platforms`}
                    className="text-[12px] font-medium text-primary hover:underline"
                  >
                    Manage
                  </Link>
                </div>
              </CardHeader>
              <CardContent className="px-0 pb-0">
                {links.length === 0 ? (
                  <p className="px-5 pb-5 text-[12px] text-muted-foreground">
                    No repository, deployment or domain links yet.
                  </p>
                ) : (
                  <div className="divide-y divide-border">
                    {links.slice(0, 5).map((link) => (
                      <div
                        key={link.id}
                        className="flex items-center justify-between gap-3 px-5 py-3"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-surface-2 text-muted-foreground">
                            <Link2 className="size-3.5" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-medium">
                              {link.label}
                            </p>
                            <p className="truncate text-[11px] text-muted-foreground">
                              {LINK_TYPE_LABEL[link.type]}
                              {link.platform ? ` · ${link.platform}` : ""}
                            </p>
                          </div>
                        </div>
                        {link.url ? (
                          <a
                            href={link.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                          >
                            {displayUrl(link.url)}
                            <ExternalLink className="size-3" />
                          </a>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <ContactsSection clientId={client.id} contacts={contacts} />
          </div>

          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Client details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-[12px]">
                <DetailRow label="Email" value={client.email || "—"} />
                <DetailRow label="Phone" value={client.phone || "—"} />
                <DetailRow label="Location" value={client.location || "—"} />
                <DetailRow
                  label="Status"
                  value={CLIENT_STATUS_LABEL[client.status]}
                />
                <DetailRow
                  label="Added"
                  value={formatDate(client.createdAt)}
                />
                <DetailRow
                  label="Updated"
                  value={formatDateTime(client.updatedAt)}
                />
                {client.notes ? (
                  <div className="border-t border-border pt-3">
                    <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                      Notes
                    </p>
                    <p className="mt-1 whitespace-pre-wrap leading-relaxed text-foreground/90">
                      {client.notes}
                    </p>
                  </div>
                ) : null}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Quick access</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <QuickLink
                  href={`/clients/${client.id}?tab=credentials`}
                  icon={<KeyRound />}
                  label="Credential manager"
                  hint={`${credentials.length} saved`}
                />
                <QuickLink
                  href={`/clients/${client.id}?tab=platforms`}
                  icon={<Globe />}
                  label="Platforms & links"
                  hint={`${links.length} saved`}
                />
                <QuickLink
                  href={`/clients/${client.id}?tab=payments`}
                  icon={<Receipt />}
                  label="Invoices"
                  hint={`${invoices.length} total`}
                />
                <QuickLink
                  href={`/clients/${client.id}?tab=notes`}
                  icon={<CalendarClock />}
                  label="Notes timeline"
                  hint={`${notes.length} entries`}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle>Latest notes</CardTitle>
                  <Link
                    href={`/clients/${client.id}?tab=notes`}
                    className="text-[12px] font-medium text-primary hover:underline"
                  >
                    All
                  </Link>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {notes.length === 0 ? (
                  <p className="text-[12px] text-muted-foreground">
                    Nothing logged yet.
                  </p>
                ) : (
                  notes.slice(0, 3).map((note) => (
                    <div key={note.id} className="border-l-2 border-border pl-2.5">
                      <p className="text-[12px] font-medium">
                        {note.title || note.body.slice(0, 40)}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground">
                        {note.body}
                      </p>
                      <p className="mt-0.5 text-[10px] text-muted-foreground">
                        {formatDateTime(note.occurredAt)}
                      </p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      ) : null}

      {activeTab === "platforms" ? (
        <PlatformsSection clientId={client.id} links={links} />
      ) : null}

      {activeTab === "credentials" ? (
        <CredentialsSection clientId={client.id} credentials={credentials} />
      ) : null}

      {activeTab === "payments" ? (
        <PaymentsSection
          clientId={client.id}
          clientName={client.name}
          clientEmail={client.email}
          clientPhone={client.phone}
          clientLocation={client.location}
          services={formValues.services}
          invoices={invoices}
          currency={currency}
          projectTotal={total}
          companyName={settings.companyName}
          companyEmail={settings.companyEmail}
          companyWebsite={settings.companyWebsite}
          today={todayISO()}
        />
      ) : null}

      {activeTab === "notes" ? (
        <NotesSection clientId={client.id} notes={notes} />
      ) : null}
    </div>
  );
}

function SummaryTile({
  label,
  value,
  hint,
  icon,
  tone = "default",
}: {
  label: string;
  value: string;
  hint: string;
  icon: ReactNode;
  tone?: "default" | "success" | "warning" | "danger";
}) {
  return (
    <div className="rounded-xl border border-border bg-surface p-3.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        <span
          className={cn(
            "flex size-6 items-center justify-center rounded-md [&_svg]:size-3.5",
            tone === "success"
              ? "bg-success-soft text-success"
              : tone === "warning"
                ? "bg-warning-soft text-warning"
                : tone === "danger"
                  ? "bg-danger-soft text-danger"
                  : "bg-surface-2 text-muted-foreground",
          )}
        >
          {icon}
        </span>
      </div>
      <p
        className={cn(
          "mt-1.5 truncate text-[15px] font-semibold tracking-tight",
          tone === "success"
            ? "text-success"
            : tone === "warning"
              ? "text-warning"
              : tone === "danger"
                ? "text-danger"
                : "text-foreground",
        )}
      >
        {value}
      </p>
      <p className="truncate text-[11px] text-muted-foreground">{hint}</p>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className="max-w-[60%] truncate text-right font-medium">
        {value}
      </span>
    </div>
  );
}

function QuickLink({
  href,
  icon,
  label,
  hint,
}: {
  href: string;
  icon: ReactNode;
  label: string;
  hint: string;
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-2.5 rounded-lg border border-border px-2.5 py-2 transition-colors hover:bg-surface-2/70"
    >
      <span className="flex size-6 items-center justify-center rounded-md bg-surface-2 text-muted-foreground [&_svg]:size-3.5">
        {icon}
      </span>
      <span className="min-w-0 flex-1 truncate text-[12px] font-medium">
        {label}
      </span>
      <span className="shrink-0 text-[10px] text-muted-foreground">{hint}</span>
    </Link>
  );
}
