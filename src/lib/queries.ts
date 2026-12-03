import "server-only";

import { cache } from "react";
import { unstable_cache } from "next/cache";
import { and, asc, desc, eq, ilike, isNotNull, or } from "drizzle-orm";

import { getDb } from "./db";
import {
  auditLogs,
  clientNotes,
  clients,
  clientServices,
  contacts,
  credentials,
  invoices,
  projectLinks,
  services,
} from "./db/schema";
import { daysUntil } from "./utils";

const fetchClientOptions = async () => {
  const db = getDb();
  return db
    .select({ id: clients.id, name: clients.name, email: clients.email })
    .from(clients)
    .orderBy(asc(clients.name));
};

export const listClientOptions =
  typeof unstable_cache === "function"
    ? unstable_cache(fetchClientOptions, ["client-options"], {
        revalidate: 60,
        tags: ["client-options"],
      })
    : fetchClientOptions;

export type ClientListFilters = {
  search?: string;
  status?: string;
  tag?: string;
};

export async function listClients(filters: ClientListFilters = {}) {
  const db = getDb();
  const conditions = [];

  if (filters.search?.trim()) {
    const term = `%${filters.search.trim()}%`;
    conditions.push(
      or(
        ilike(clients.name, term),
        ilike(clients.email, term),
        ilike(clients.phone, term),
        ilike(clients.location, term),
      ),
    );
  }

  if (
    filters.status &&
    ["lead", "active", "paused", "completed", "archived"].includes(
      filters.status,
    )
  ) {
    conditions.push(
      eq(
        clients.status,
        filters.status as
          | "lead"
          | "active"
          | "paused"
          | "completed"
          | "archived",
      ),
    );
  }

  const rows = await db.query.clients.findMany({
    where: conditions.length ? and(...conditions) : undefined,
    orderBy: [desc(clients.createdAt)],
    with: {
      clientServices: {
        columns: {
          id: true,
          serviceId: true,
          price: true,
          status: true,
          expiresOn: true,
        },
        with: {
          service: {
            columns: { name: true },
          },
        },
        orderBy: [desc(clientServices.createdAt)],
      },
      invoices: {
        columns: {
          kind: true,
          status: true,
          amount: true,
          advancePaid: true,
        },
      },
    },
  });

  if (!filters.tag) return rows;

  const tag = filters.tag.toLowerCase();
  return rows.filter((row) =>
    row.tags.some((item) => item.toLowerCase() === tag),
  );
}

export const getClientDetail = cache(async (id: string) => {
  const db = getDb();

  return db.query.clients.findFirst({
    where: eq(clients.id, id),
    with: {
      contacts: { orderBy: [desc(contacts.isPrimary)] },
      clientServices: {
        with: { service: true },
        orderBy: [desc(clientServices.createdAt)],
      },
      projectLinks: { orderBy: [desc(projectLinks.createdAt)] },
      credentials: { orderBy: [desc(credentials.createdAt)] },
      invoices: {
        columns: { pdfBase64: false },
        orderBy: [desc(invoices.createdAt)],
      },
      timeline: { orderBy: [desc(clientNotes.occurredAt)] },
    },
  });
});

export async function listServiceOptions() {
  const db = getDb();
  return db
    .select({
      id: services.id,
      name: services.name,
      defaultPrice: services.defaultPrice,
      active: services.active,
      category: services.category,
    })
    .from(services)
    .orderBy(asc(services.name));
}

export async function listServicesWithUsage() {
  const db = getDb();
  const rows = await db.query.services.findMany({
    orderBy: [asc(services.name)],
    with: {
      clientServices: {
        columns: { price: true },
        with: {
          client: {
            columns: { id: true, name: true },
          },
        },
      },
    },
  });

  return rows.map((service) => ({
    ...service,
    usageCount: service.clientServices.length,
    totalBilled: service.clientServices.reduce(
      (sum, item) => sum + Number(item.price),
      0,
    ),
    clients: service.clientServices.map((item) => ({
      id: item.client.id,
      name: item.client.name,
    })),
  }));
}

export async function listAuditLogs(limit = 100) {
  const db = getDb();
  return db
    .select()
    .from(auditLogs)
    .orderBy(desc(auditLogs.createdAt))
    .limit(limit);
}

export async function getDashboardData() {
  const db = getDb();

  const [
    clientRows,
    assignmentRows,
    invoiceRows,
    serviceRows,
    renewalAssignments,
    renewalLinks,
    auditRows,
  ] = await Promise.all([
    db
      .select({
        id: clients.id,
        name: clients.name,
        email: clients.email,
        status: clients.status,
        createdAt: clients.createdAt,
      })
      .from(clients)
      .orderBy(desc(clients.createdAt)),
    db
      .select({
        id: clientServices.id,
        clientId: clientServices.clientId,
        serviceId: clientServices.serviceId,
        price: clientServices.price,
        status: clientServices.status,
      })
      .from(clientServices),
    db
      .select({
        id: invoices.id,
        clientId: invoices.clientId,
        kind: invoices.kind,
        amount: invoices.amount,
        advancePaid: invoices.advancePaid,
        status: invoices.status,
        dueDate: invoices.dueDate,
        paidOn: invoices.paidOn,
        reference: invoices.reference,
        createdAt: invoices.createdAt,
      })
      .from(invoices),
    db
      .select({ id: services.id, name: services.name })
      .from(services)
      .orderBy(asc(services.name)),
    db.query.clientServices.findMany({
      where: isNotNull(clientServices.expiresOn),
      with: {
        client: { columns: { id: true, name: true } },
        service: { columns: { name: true } },
      },
      orderBy: [asc(clientServices.expiresOn)],
    }),
    db.query.projectLinks.findMany({
      where: isNotNull(projectLinks.expiresOn),
      with: {
        client: { columns: { id: true, name: true } },
      },
      orderBy: [asc(projectLinks.expiresOn)],
    }),
    db
      .select()
      .from(auditLogs)
      .orderBy(desc(auditLogs.createdAt))
      .limit(6),
  ]);

  const totalClients = clientRows.length;
  const activeClients = clientRows.filter(
    (client) => client.status === "active",
  ).length;
  const totalProjectValue = assignmentRows.reduce(
    (sum, item) => sum + Number(item.price),
    0,
  );
  const invoiceOnly = invoiceRows.filter(
    (invoice) => invoice.kind === "invoice",
  );
  const collected =
    invoiceOnly
      .filter(
        (invoice) =>
          invoice.status === "paid" || invoice.status === "partially_paid",
      )
      .reduce((sum, invoice) => sum + Number(invoice.amount), 0) +
    invoiceOnly.reduce(
      (sum, invoice) => sum + Number(invoice.advancePaid ?? 0),
      0,
    );
  const outstanding = Math.max(0, totalProjectValue - collected);

  const renewals = [
    ...renewalAssignments
      .map((item) => ({
        id: `service-${item.id}`,
        clientId: item.clientId,
        clientName: item.client.name,
        label: item.service.name,
        kind: "Service" as const,
        date: item.expiresOn,
      }))
      .filter((item) => {
        const days = daysUntil(item.date);
        return days !== null && days <= 45;
      }),
    ...renewalLinks
      .map((item) => ({
        id: `link-${item.id}`,
        clientId: item.clientId,
        clientName: item.client.name,
        label: item.label,
        kind: item.type === "domain" ? ("Domain" as const) : ("Link" as const),
        date: item.expiresOn,
      }))
      .filter((item) => {
        const days = daysUntil(item.date);
        return days !== null && days <= 45;
      }),
    ...invoiceOnly
      .filter((invoice) => invoice.status !== "paid" && invoice.dueDate)
      .map((invoice) => {
        const client = clientRows.find((row) => row.id === invoice.clientId);
        return {
          id: `invoice-${invoice.id}`,
          clientId: invoice.clientId,
          clientName: client?.name ?? "Client",
          label: `Invoice ${invoice.reference ?? ""}`.trim(),
          kind: "Invoice" as const,
          date: invoice.dueDate,
        };
      })
      .filter((item) => {
        const days = daysUntil(item.date);
        return days !== null && days <= 45;
      }),
  ]
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .slice(0, 8);

  const serviceNameById = new Map(serviceRows.map((row) => [row.id, row.name]));
  const serviceBreakdown = new Map<
    string,
    { name: string; count: number; value: number }
  >();

  for (const assignment of assignmentRows) {
    const name = serviceNameById.get(assignment.serviceId) ?? "Other";
    const current = serviceBreakdown.get(name) ?? {
      name,
      count: 0,
      value: 0,
    };
    current.count += 1;
    current.value += Number(assignment.price);
    serviceBreakdown.set(name, current);
  }

  const months: { key: string; label: string; value: number }[] = [];
  const now = new Date();
  for (let index = 5; index >= 0; index -= 1) {
    const date = new Date(now.getFullYear(), now.getMonth() - index, 1);
    months.push({
      key: `${date.getFullYear()}-${date.getMonth()}`,
      label: date.toLocaleDateString("en-GB", { month: "short" }),
      value: 0,
    });
  }

  for (const invoice of invoiceOnly) {
    if (invoice.status !== "paid") continue;
    const date = invoice.paidOn
      ? new Date(`${invoice.paidOn}T00:00:00`)
      : new Date(invoice.createdAt);
    const key = `${date.getFullYear()}-${date.getMonth()}`;
    const month = months.find((item) => item.key === key);
    if (month) month.value += Number(invoice.amount);
  }

  return {
    totalClients,
    activeClients,
    totalProjectValue,
    collected,
    outstanding,
    renewals,
    recentClients: clientRows.slice(0, 5),
    recentActivity: auditRows,
    serviceBreakdown: [...serviceBreakdown.values()]
      .sort((a, b) => b.count - a.count)
      .slice(0, 6),
    revenueByMonth: months,
  };
}

export async function getCredentialHealth() {
  const db = getDb();
  const rows = await db
    .select({
      id: credentials.id,
      platform: credentials.platform,
      clientId: credentials.clientId,
      lastRotatedAt: credentials.lastRotatedAt,
    })
    .from(credentials);

  const cutoff = Date.now() - 1000 * 60 * 60 * 24 * 180;

  const stale = rows.filter(
    (row) =>
      !row.lastRotatedAt || new Date(row.lastRotatedAt).getTime() < cutoff,
  );

  return {
    total: rows.length,
    stale: stale.length,
    staleItems: stale.slice(0, 5),
  };
}

export async function getClientSearchIndex() {
  const db = getDb();
  return db
    .select({ id: clients.id, name: clients.name, email: clients.email })
    .from(clients)
    .orderBy(asc(clients.name));
}
