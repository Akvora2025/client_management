import type { InvoiceView } from "@/lib/client-types";

export type PaidServiceInfo = {
  invoiceId: string;
  reference: string | null;
  paidOn: string | null;
  amount: number;
};

/**
 * Services that have been paid on a `paid` invoice.
 * Pending/overdue invoices do not count.
 */
export function paidServiceMap(
  invoices: InvoiceView[],
  options?: { excludeInvoiceId?: string },
): Map<string, PaidServiceInfo> {
  const map = new Map<string, PaidServiceInfo>();

  for (const invoice of invoices) {
    if (invoice.kind !== "invoice") continue;
    if (invoice.status !== "paid") continue;
    if (options?.excludeInvoiceId && invoice.id === options.excludeInvoiceId) {
      continue;
    }
    for (const item of invoice.items) {
      if (!item.serviceId || map.has(item.serviceId)) continue;
      map.set(item.serviceId, {
        invoiceId: invoice.id,
        reference: invoice.reference,
        paidOn: invoice.paidOn,
        amount: Number(item.price) || 0,
      });
    }
  }

  return map;
}

/** Money received: paid and partially_paid invoices plus every advance, regardless of status. */
export function collectedTotal(invoices: InvoiceView[]): number {
  return invoices.reduce(
    (sum, invoice) =>
      invoice.kind === "invoice"
        ? sum +
          (invoice.status === "paid" || invoice.status === "partially_paid"
            ? Number(invoice.amount) || 0
            : 0) +
          (Number(invoice.advancePaid) || 0)
        : sum,
    0,
  );
}

/** What is still owed on the whole project. */
export function outstandingTotal(
  invoices: InvoiceView[],
  projectTotal: number,
): number {
  return Math.max(0, projectTotal - collectedTotal(invoices));
}
