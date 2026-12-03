"use client";

import {
  useActionState,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import dynamic from "next/dynamic";
import { Check, Eye, FileText, Pencil, Plus, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";

import {
  addInvoice,
  deleteInvoice,
  markInvoicePaid,
  sendInvoiceEmail,
  updateInvoice,
} from "@/actions/invoices";
import { DownloadInvoiceButton } from "@/components/clients/download-invoice-button";

const InvoiceDocument = dynamic(
  () =>
    import("@/components/clients/invoice-document").then(
      (m) => m.InvoiceDocument,
    ),
  { ssr: false },
);
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Input, NumberInput, Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import type { ActionState } from "@/lib/action-state";
import type { ClientServiceView, InvoiceView } from "@/lib/client-types";
import { INVOICE_STATUSES, INVOICE_STATUS_LABEL, INVOICE_STATUS_TONE } from "@/lib/constants";
import type { InvoiceStatus } from "@/lib/db/schema";
import {
  collectedTotal,
  outstandingTotal,
  paidServiceMap,
  type PaidServiceInfo,
} from "@/lib/invoice-payments";
import { cn, formatDate, formatMoney, toNumber } from "@/lib/utils";

function nextReferenceNumber(list: InvoiceView[]): number {
  let max = 0;
  for (const invoice of list) {
    const match = invoice.reference?.match(/(\d+)\s*$/);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return max + 1;
}

function defaultEmailSubject(invoice: InvoiceView, companyName: string) {
  const reference = invoice.reference ? ` ${invoice.reference}` : "";
  const label = invoice.kind === "quotation" ? "quotation" : "invoice";
  return `Your ${label}${reference} from ${companyName}`;
}

function defaultEmailBody(
  invoice: InvoiceView,
  clientName: string,
  companyName: string,
  projectTotal: number,
) {
  const isQuotation = invoice.kind === "quotation";
  const isPaid = invoice.status === "paid";
  const isPartiallyPaid =
    invoice.status === "partially_paid" || toNumber(invoice.pendingAmount) > 0;
  const reference = invoice.reference ? ` ${invoice.reference}` : "";
  const lines: string[] = [];

  lines.push(
    isQuotation
      ? "Your quotation is ready"
      : isPaid
        ? "Your invoice is completely paid"
        : isPartiallyPaid
          ? "Your invoice is partially paid"
          : "Your invoice is attached",
  );
  lines.push("");
  lines.push(`Hello ${clientName},`);
  lines.push("");

  if (isQuotation) {
    lines.push(
      "This is your quotation for all the services listed below. Please download the attached quotation for your records.",
    );
  } else if (isPaid) {
    lines.push(
      `Thank you for your payment. Your invoice${reference} has been completely paid. Please download the attached invoice for your records.`,
    );
  } else if (isPartiallyPaid) {
    lines.push(
      `Thank you for your partial payment. Your invoice${reference} is attached with the remaining pending balance details.`,
    );
  } else {
    lines.push(
      `Your invoice${reference} is attached, but some services still need to be paid. Please review the invoice and complete the remaining payment.`,
    );
  }

  lines.push("");
  if (invoice.items.length > 0) {
    lines.push("Services:");
    lines.push("");
    for (const item of invoice.items) {
      lines.push(`- ${item.name} — ${formatMoney(item.price, invoice.currency)}`);
    }
    lines.push("");
  }

  if (isQuotation) {
    lines.push(
      `Quotation total: ${formatMoney(invoice.amount, invoice.currency)}`,
    );
    if (invoice.dueDate) {
      lines.push(`Valid until: ${formatDate(invoice.dueDate)}`);
    }
  } else {
    lines.push(`Paid: ${formatMoney(invoice.amount, invoice.currency)}`);
    if (isPartiallyPaid) {
      lines.push(
        `Pending: ${formatMoney(invoice.pendingAmount, invoice.currency)}`,
      );
    }
    lines.push(
      `Paid on: ${invoice.paidOn ? formatDate(invoice.paidOn) : "—"}`,
    );
    lines.push(
      `Advance paid: ${formatMoney(invoice.advancePaid, invoice.currency)}`,
    );
    lines.push(
      `Project total: ${formatMoney(projectTotal, invoice.currency)}`,
    );
    lines.push(`Payment method: ${invoice.method || "—"}`);
  }

  lines.push("");
  lines.push(
    "We are here to help you, and we would be glad to support you with more services in the future. If you need any features or assistance, please reach out to us — we are always here to help.",
  );
  lines.push("");
  lines.push("Warm regards,");
  lines.push(companyName);

  return lines.join("\n");
}

export function PaymentsSection({
  clientId,
  clientName,
  clientEmail,
  clientPhone,
  clientLocation,
  services,
  invoices,
  currency,
  projectTotal,
  companyName,
  companyEmail,
  companyWebsite,
  today,
}: {
  clientId: string;
  clientName: string;
  clientEmail: string | null;
  clientPhone: string | null;
  clientLocation: string | null;
  services: ClientServiceView[];
  invoices: InvoiceView[];
  currency: string;
  projectTotal: number;
  companyName: string;
  companyEmail?: string | null;
  companyWebsite?: string | null;
  today: string;
}) {
  const [addOpen, setAddOpen] = useState(false);
  const [quotationOpen, setQuotationOpen] = useState(false);
  const [previewInvoice, setPreviewInvoice] = useState<InvoiceView | null>(null);
  const [editInvoice, setEditInvoice] = useState<InvoiceView | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<InvoiceView | null>(null);
  const [sendTargetId, setSendTargetId] = useState<string | null>(null);
  const [markingId, setMarkingId] = useState<string | null>(null);

  // Derive the invoice from the latest server props so the send dialog opens
  // automatically once the refreshed list contains the saved invoice.
  const sendTarget = sendTargetId
    ? invoices.find((invoice) => invoice.id === sendTargetId) ?? null
    : null;

  const handleMarkPaid = async (invoice: InvoiceView) => {
    setMarkingId(invoice.id);
    const result = await markInvoicePaid(invoice.id, clientId);
    setMarkingId(null);
    if (result?.error) toast.error(result.error);
    else toast.success(result?.message ?? "Invoice marked as paid.");
  };

  const paid = collectedTotal(invoices);
  const outstanding = outstandingTotal(invoices, projectTotal);
  const paidServices = paidServiceMap(invoices);

  const invoiceList = useMemo(
    () => invoices.filter((invoice) => invoice.kind === "invoice"),
    [invoices],
  );
  const quotationList = useMemo(
    () => invoices.filter((invoice) => invoice.kind === "quotation"),
    [invoices],
  );

  const nextNumber = useMemo(
    () => nextReferenceNumber(invoiceList),
    [invoiceList],
  );
  const nextQuotationNumber = useMemo(
    () => nextReferenceNumber(quotationList),
    [quotationList],
  );

  const openInvoice = (id: string) => {
    const target = invoices.find((invoice) => invoice.id === id);
    if (!target) return;
    setAddOpen(false);
    setEditInvoice(target);
  };

  const renderRow = (invoice: InvoiceView) => {
    const isQuotation = invoice.kind === "quotation";
    return (
      <div
        key={invoice.id}
        className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-3.5 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-muted-foreground">
            <span className="text-[10px] font-bold">
              {isQuotation ? "QTN" : "PDF"}
            </span>
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="text-[13px] font-semibold">
                {formatMoney(invoice.amount, invoice.currency)}
              </p>
              {isQuotation ? (
                <Badge tone="info">Quotation</Badge>
              ) : (
                <Badge tone={INVOICE_STATUS_TONE[invoice.status]}>
                  {INVOICE_STATUS_LABEL[invoice.status]}
                </Badge>
              )}
              {invoice.sentAt ? (
                <Badge tone="neutral">Sent</Badge>
              ) : null}
            </div>
            <p className="truncate text-[11px] text-muted-foreground">
              {invoice.reference ? `${invoice.reference} · ` : ""}
              {isQuotation
                ? invoice.dueDate
                  ? `Valid until ${formatDate(invoice.dueDate)}`
                  : "No expiry"
                : invoice.status === "paid"
                  ? `Paid ${formatDate(invoice.paidOn)}`
                  : invoice.dueDate
                    ? `Due ${formatDate(invoice.dueDate)}`
                    : "No due date"}
              {invoice.items.length > 0
                ? ` · ${invoice.items.length} item${
                    invoice.items.length === 1 ? "" : "s"
                  }`
                : ""}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-0.5 self-end sm:self-auto">
          {!isQuotation && invoice.status !== "paid" ? (
            <button
              type="button"
              onClick={() => handleMarkPaid(invoice)}
              disabled={markingId === invoice.id}
              aria-label="Mark as paid"
              title="Mark as paid"
              className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-success-soft hover:text-success disabled:opacity-50"
            >
              <Check className="size-3.5" />
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setPreviewInvoice(invoice)}
            aria-label={isQuotation ? "Preview quotation" : "Preview invoice"}
            title={isQuotation ? "Preview quotation" : "Preview invoice"}
            className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
          >
            <Eye className="size-3.5" />
          </button>
          <DownloadInvoiceButton
            invoiceId={invoice.id}
            clientName={clientName}
            iconOnly
          />
          <a
            href={`/api/invoices/${invoice.id}/pdf`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
            aria-label={isQuotation ? "View quotation" : "View invoice"}
            title={isQuotation ? "View quotation" : "View invoice"}
          >
            <span className="text-[10px] font-bold">PDF</span>
          </a>
          <button
            type="button"
            onClick={() => setSendTargetId(invoice.id)}
            aria-label={isQuotation ? "Send quotation" : "Send invoice"}
            title="Send"
            className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
          >
            <Send className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setEditInvoice(invoice)}
            aria-label={isQuotation ? "Edit quotation" : "Edit invoice"}
            className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
          >
            <Pencil className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(invoice)}
            aria-label={isQuotation ? "Delete quotation" : "Delete invoice"}
            className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-danger-soft hover:text-danger"
          >
            <Trash2 className="size-3.5" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight">
            Payments, invoices &amp; quotations
          </h2>
          <p className="text-[12px] text-muted-foreground">
            Build an invoice for paid services, or a quotation for a proposal.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setQuotationOpen(true)}
          >
            <FileText />
            New quotation
          </Button>
          <Button size="sm" onClick={() => setAddOpen(true)}>
            <Plus />
            Add invoice
          </Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-border bg-surface p-4">
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Invoices
          </p>
          <p className="mt-1 text-lg font-semibold">{invoiceList.length}</p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Quotations
          </p>
          <p className="mt-1 text-lg font-semibold">{quotationList.length}</p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Collected
          </p>
          <p className="mt-1 text-lg font-semibold text-success">
            {formatMoney(paid, currency)}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Outstanding
          </p>
          <p
            className={cn(
              "mt-1 text-lg font-semibold",
              outstanding > 0 ? "text-danger" : "text-foreground",
            )}
          >
            {formatMoney(outstanding, currency)}
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-[13px] font-semibold">Invoices</h3>
          <span className="text-[11px] text-muted-foreground">
            {invoiceList.length}
          </span>
        </div>
        {invoiceList.length === 0 ? (
          <div className="rounded-xl border border-border bg-surface">
            <EmptyState
              icon={<Plus />}
              title="No invoices yet"
              description="Create your first invoice by selecting the services this client paid for."
              action={
                <Button size="sm" onClick={() => setAddOpen(true)}>
                  <Plus />
                  Add invoice
                </Button>
              }
            />
          </div>
        ) : (
          <div className="space-y-2">{invoiceList.map(renderRow)}</div>
        )}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-[13px] font-semibold">Quotations</h3>
          <span className="text-[11px] text-muted-foreground">
            {quotationList.length}
          </span>
        </div>
        {quotationList.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-surface p-4 text-[12px] text-muted-foreground">
            No quotations yet. Use “New quotation” to prepare one for this
            client.
          </div>
        ) : (
          <div className="space-y-2">{quotationList.map(renderRow)}</div>
        )}
      </div>

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="New invoice"
        description="Select the services this client paid for. The invoice is saved as a PDF."
        size="xxl"
        bodyClassName="lg:overflow-hidden"
      >
        <InvoiceBuilder
          kind="invoice"
          clientId={clientId}
          clientName={clientName}
          clientEmail={clientEmail}
          clientPhone={clientPhone}
          clientLocation={clientLocation}
          services={services}
          currency={currency}
          projectTotal={projectTotal}
          companyName={companyName}
          companyEmail={companyEmail}
          companyWebsite={companyWebsite}
          today={today}
          nextNumber={nextNumber}
          paidServices={paidServices}
          onOpenInvoice={openInvoice}
          onDone={(savedId) => {
            setAddOpen(false);
            if (savedId) setSendTargetId(savedId);
          }}
        />
      </Modal>

      <Modal
        open={quotationOpen}
        onClose={() => setQuotationOpen(false)}
        title="New quotation"
        description="Select the services to include. The quotation is saved as a PDF."
        size="xxl"
        bodyClassName="lg:overflow-hidden"
      >
        <InvoiceBuilder
          kind="quotation"
          clientId={clientId}
          clientName={clientName}
          clientEmail={clientEmail}
          clientPhone={clientPhone}
          clientLocation={clientLocation}
          services={services}
          currency={currency}
          projectTotal={projectTotal}
          companyName={companyName}
          companyEmail={companyEmail}
          companyWebsite={companyWebsite}
          today={today}
          nextNumber={nextQuotationNumber}
          paidServices={paidServices}
          onOpenInvoice={openInvoice}
          onDone={(savedId) => {
            setQuotationOpen(false);
            if (savedId) setSendTargetId(savedId);
          }}
        />
      </Modal>

      <Modal
        open={editInvoice !== null}
        onClose={() => setEditInvoice(null)}
        title={
          editInvoice?.kind === "quotation" ? "Edit quotation" : "Edit invoice"
        }
        size="xxl"
        bodyClassName="lg:overflow-hidden"
      >
        {editInvoice ? (
          <InvoiceBuilder
            key={editInvoice.id}
            kind={editInvoice.kind}
            clientId={clientId}
            clientName={clientName}
            clientEmail={clientEmail}
            clientPhone={clientPhone}
            clientLocation={clientLocation}
            services={services}
            currency={currency}
            projectTotal={projectTotal}
            companyName={companyName}
            companyEmail={companyEmail}
            companyWebsite={companyWebsite}
            today={today}
            invoice={editInvoice}
            paidServices={paidServiceMap(invoices, {
              excludeInvoiceId: editInvoice.id,
            })}
            onOpenInvoice={openInvoice}
            onDone={() => setEditInvoice(null)}
          />
        ) : null}
      </Modal>

      <Modal
        open={previewInvoice !== null}
        onClose={() => setPreviewInvoice(null)}
        title={
          previewInvoice?.kind === "quotation"
            ? "Quotation preview"
            : "Invoice preview"
        }
        size="xl"
      >
        {previewInvoice ? (
          <div className="space-y-4">
            <InvoiceDocument
              kind={previewInvoice.kind}
              reference={previewInvoice.reference}
              date={previewInvoice.createdAt}
              dueDate={previewInvoice.dueDate}
              status={previewInvoice.status}
              companyName={companyName}
              companyEmail={companyEmail}
              companyWebsite={companyWebsite}
              clientName={clientName}
              clientEmail={clientEmail}
              clientPhone={clientPhone}
              clientLocation={clientLocation}
              rows={
                previewInvoice.items.length > 0
                  ? previewInvoice.items.map((item, index) => ({
                      id: item.serviceId ?? `item-${index}`,
                      name: item.name,
                      price: item.price,
                      selected: true,
                    }))
                  : [
                      {
                        id: "amount-row",
                        name:
                          previewInvoice.kind === "quotation"
                            ? "Quotation amount"
                            : "Invoice amount",
                        price: previewInvoice.amount,
                        selected: true,
                      },
                    ]
              }
              currency={previewInvoice.currency}
              paidAmount={toNumber(previewInvoice.amount)}
              pendingAmount={toNumber(previewInvoice.pendingAmount)}
              advancePaid={toNumber(previewInvoice.advancePaid)}
              projectTotal={projectTotal}
              remainingUnpaid={Math.max(
                0,
                projectTotal -
                  toNumber(previewInvoice.amount) -
                  toNumber(previewInvoice.advancePaid),
              )}
              method={previewInvoice.method}
              notes={previewInvoice.notes}
            />
            <div className="flex flex-wrap items-center justify-end gap-2">
              <a
                href={`/api/invoices/${previewInvoice.id}/pdf`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-2 px-3 py-1.5 text-[12px] font-medium hover:bg-surface"
              >
                Open PDF
              </a>
              <DownloadInvoiceButton
                invoiceId={previewInvoice.id}
                clientName={clientName}
                variant="default"
                label={
                  previewInvoice.kind === "quotation"
                    ? "Download quotation"
                    : "Download PDF"
                }
              />
            </div>
          </div>
        ) : null}
      </Modal>

      <SendInvoiceModal
        key={sendTarget?.id ?? "closed"}
        open={sendTarget !== null}
        onClose={() => setSendTargetId(null)}
        invoice={sendTarget}
        clientName={clientName}
        clientEmail={clientEmail}
        clientPhone={clientPhone}
        companyName={companyName}
        projectTotal={projectTotal}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={
          deleteTarget?.kind === "quotation"
            ? "Delete quotation?"
            : "Delete invoice?"
        }
        description={
          deleteTarget?.kind === "quotation"
            ? "This removes the quotation record for this client."
            : "This removes the invoice record for this client."
        }
        onConfirm={() => deleteInvoice(deleteTarget!.id, clientId)}
      />
    </div>
  );
}

function InvoiceBuilder({
  kind = "invoice",
  clientId,
  clientName,
  clientEmail,
  clientPhone,
  clientLocation,
  services,
  currency,
  projectTotal,
  companyName,
  companyEmail,
  companyWebsite,
  today,
  nextNumber,
  invoice,
  paidServices,
  onOpenInvoice,
  onDone,
}: {
  kind?: "invoice" | "quotation";
  clientId: string;
  clientName: string;
  clientEmail: string | null;
  clientPhone: string | null;
  clientLocation: string | null;
  services: ClientServiceView[];
  currency: string;
  projectTotal: number;
  companyName: string;
  companyEmail?: string | null;
  companyWebsite?: string | null;
  today: string;
  nextNumber?: number;
  invoice?: InvoiceView;
  paidServices: Map<string, PaidServiceInfo>;
  onOpenInvoice: (invoiceId: string) => void;
  onDone: (savedId?: string) => void;
}) {
  const isQuotation = kind === "quotation";
  const action = useMemo(() => {
    if (invoice) return updateInvoice.bind(null, invoice.id, clientId);
    return addInvoice.bind(null, clientId);
  }, [invoice, clientId]);

  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    action,
    undefined,
  );

  const selectableServices = useMemo(
    () =>
      isQuotation
        ? services
        : services.filter(
            (service) => !paidServices.has(service.serviceId),
          ),
    [services, paidServices, isQuotation],
  );

  const initialSelected = useMemo(() => {
    if (invoice) {
      return new Set(
        invoice.items
          .map((item) => item.serviceId)
          .filter((id): id is string => Boolean(id)),
      );
    }
    return new Set(selectableServices.map((service) => service.serviceId));
  }, [invoice, selectableServices]);

  const [selected, setSelected] = useState<Set<string>>(initialSelected);
  const [status, setStatus] = useState<InvoiceStatus>(
    invoice?.status ?? (isQuotation ? "pending" : "paid"),
  );
  const [dueDate, setDueDate] = useState(invoice?.dueDate ?? "");
  const [paidOn, setPaidOn] = useState(invoice?.paidOn ?? (invoice ? "" : today));
  const [method, setMethod] = useState(invoice?.method ?? "");
  const [advancePaid, setAdvancePaid] = useState(() => {
    const value = toNumber(invoice?.advancePaid);
    return value === 0 ? "" : invoice?.advancePaid ?? "";
  });
  const [pendingAmount, setPendingAmount] = useState(() => {
    const value = toNumber(invoice?.pendingAmount);
    return value === 0 ? "" : invoice?.pendingAmount ?? "";
  });
  const [reference, setReference] = useState(
    invoice?.reference ??
      `${isQuotation ? "QUO" : "INV"}-${today.slice(0, 4)}-${String(
        nextNumber ?? 1,
      ).padStart(3, "0")}`,
  );
  const [notes, setNotes] = useState(invoice?.notes ?? "");
  const handled = useRef<ActionState>(undefined);

  useEffect(() => {
    if (!state || state === handled.current) return;
    handled.current = state;
    if (state.ok) {
      toast.success(state.message ?? "Saved.");
      onDone(state.id);
    } else if (state.error) {
      toast.error(state.error);
    }
  }, [state, onDone]);

  const toggle = (serviceId: string) => {
    const paidInfo = paidServices.get(serviceId);
    if (!isQuotation && paidInfo) {
      onOpenInvoice(paidInfo.invoiceId);
      return;
    }
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(serviceId)) next.delete(serviceId);
      else next.add(serviceId);
      return next;
    });
  };

  const selectedTotal = useMemo(
    () =>
      services
        .filter((service) => selected.has(service.serviceId))
        .reduce((sum, service) => sum + toNumber(service.price), 0),
    [services, selected],
  );

  const alreadyPaidTotal = useMemo(
    () =>
      services
        .filter((service) => paidServices.has(service.serviceId))
        .reduce((sum, service) => sum + toNumber(service.price), 0),
    [services, paidServices],
  );

  const advance = toNumber(advancePaid);
  const pendingAmt =
    !isQuotation && status === "partially_paid"
      ? Math.min(selectedTotal, Math.max(0, toNumber(pendingAmount)))
      : 0;
  const paidAmt =
    !isQuotation && status === "partially_paid"
      ? Math.max(0, selectedTotal - pendingAmt)
      : selectedTotal;
  const thisInvoicePaid =
    status === "paid" || status === "partially_paid" ? paidAmt : 0;
  const remaining = Math.max(
    0,
    projectTotal - alreadyPaidTotal - thisInvoicePaid - advance,
  );

  const itemsPayload = useMemo(
    () =>
      JSON.stringify(
        services
          .filter((service) => selected.has(service.serviceId))
          .map((service) => ({
            serviceId: service.serviceId,
            name: service.serviceName,
            price: toNumber(service.price),
          })),
      ),
    [services, selected],
  );

  const allSelected =
    selectableServices.length > 0 &&
    selectableServices.every((service) => selected.has(service.serviceId));

  return (
    <form action={formAction} className="space-y-4">
      {state?.error ? (
        <div className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2.5 text-[12px] text-danger">
          {state.error}
        </div>
      ) : null}

      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="items" value={itemsPayload} />
      <input type="hidden" name="amount" value={paidAmt} />
      <input type="hidden" name="pendingAmount" value={pendingAmt} />
      <input type="hidden" name="advancePaid" value={advancePaid || 0} />
      <input type="hidden" name="currency" value={currency} />

      <div className="grid gap-6 lg:grid-cols-[360px_1fr] lg:items-start">
        {/* Left side: Form placeholders & actions */}
        <div className="space-y-4 lg:max-h-[calc(90vh-115px)] lg:overflow-y-auto lg:pr-2">
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-1">
            <Field label="Reference" htmlFor="reference">
              <Input
                id="reference"
                name="reference"
                value={reference}
                onChange={(event) => setReference(event.target.value)}
                placeholder={isQuotation ? "QUO-2026-001" : "INV-2026-001"}
              />
            </Field>
            {isQuotation ? (
              <Field label="Valid until" htmlFor="dueDate">
                <Input
                  id="dueDate"
                  name="dueDate"
                  type="date"
                  value={dueDate}
                  onChange={(event) => setDueDate(event.target.value)}
                />
              </Field>
            ) : (
              <>
                <Field label="Status" htmlFor="status">
                  <Select
                    id="status"
                    name="status"
                    value={status}
                    onChange={(event) =>
                      setStatus(event.target.value as InvoiceStatus)
                    }
                  >
                    {INVOICE_STATUSES.map((item) => (
                      <option key={item} value={item}>
                        {INVOICE_STATUS_LABEL[item]}
                      </option>
                    ))}
                  </Select>
                </Field>
                {status === "partially_paid" ? (
                  <Field
                    label="Pending amount"
                    htmlFor="pendingAmount"
                    hint="Subtracted from selected total so Paid + Pending = Project total."
                  >
                    <NumberInput
                      id="pendingAmount"
                      name="pendingAmount"
                      min="0"
                      max={selectedTotal}
                      step="0.01"
                      value={pendingAmount}
                      onChange={(event) => setPendingAmount(event.target.value)}
                      placeholder={`Pending in ${currency}`}
                    />
                  </Field>
                ) : null}
                <Field label="Paid on" htmlFor="paidOn">
                  <Input
                    id="paidOn"
                    name="paidOn"
                    type="date"
                    value={paidOn}
                    onChange={(event) => setPaidOn(event.target.value)}
                  />
                </Field>
                <Field
                  label="Advance paid"
                  htmlFor="advancePaid"
                  hint="Leave blank if no advance was paid."
                >
                  <NumberInput
                    id="advancePaid"
                    name="advancePaid"
                    min="0"
                    step="0.01"
                    value={advancePaid}
                    onChange={(event) => setAdvancePaid(event.target.value)}
                    placeholder={`Amount in ${currency}`}
                  />
                </Field>
                <Field label="Payment method" htmlFor="method">
                  <Select
                    id="method"
                    name="method"
                    value={method}
                    onChange={(event) => setMethod(event.target.value)}
                  >
                    <option value="">Not specified</option>
                    {[
                      "UPI",
                      "Bank transfer",
                      "Credit card",
                      "Debit card",
                      "PayPal",
                      "Cash",
                      "Other",
                    ].map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </Select>
                </Field>
              </>
            )}
          </div>

          <Field label="Notes" htmlFor="notes">
            <Textarea
              id="notes"
              name="notes"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder={
                isQuotation
                  ? "Scope, timeline, terms…"
                  : "Advance payment, part of project…"
              }
            />
          </Field>

          <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
            <Button
              type="button"
              variant="ghost"
              onClick={() => onDone()}
              disabled={pending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={
                pending || (services.length > 0 && selected.size === 0)
              }
            >
              {pending
                ? "Saving…"
                : invoice
                  ? "Save changes"
                  : isQuotation
                    ? "Save quotation"
                    : "Save invoice"}
            </Button>
          </div>
        </div>

        {/* Right side: Live Invoice / Quotation Preview */}
        <div className="min-w-0 lg:max-h-[calc(90vh-115px)] lg:overflow-y-auto lg:pr-1">
          <InvoiceDocument
            kind={kind}
            reference={reference}
            date={invoice ? invoice.createdAt : today}
            dueDate={isQuotation ? dueDate || null : null}
            status={status}
            companyName={companyName}
            companyEmail={companyEmail}
            companyWebsite={companyWebsite}
            clientName={clientName}
            clientEmail={clientEmail}
            clientPhone={clientPhone}
            clientLocation={clientLocation}
            rows={services.map((service) => ({
              id: service.id,
              name: service.serviceName,
              price: service.price,
              selected: selected.has(service.serviceId),
              onToggle: () => toggle(service.serviceId),
            }))}
            currency={currency}
            paidAmount={paidAmt}
            pendingAmount={pendingAmt}
            advancePaid={advance}
            projectTotal={projectTotal}
            remainingUnpaid={remaining}
            method={method || null}
            notes={notes || null}
            selectionBar={
              <div className="flex items-center justify-between text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    if (allSelected) setSelected(new Set());
                    else
                      setSelected(
                        new Set(selectableServices.map((s) => s.serviceId)),
                      );
                  }}
                  className="font-medium text-zinc-500 hover:text-zinc-900"
                >
                  {allSelected ? "Deselect all" : "Select all"}
                </button>
                <span className="text-zinc-400">
                  {selected.size} of {services.length} selected
                </span>
              </div>
            }
          />
        </div>
      </div>
    </form>
  );
}

function SendInvoiceModal({
  open,
  onClose,
  invoice,
  clientName,
  clientEmail,
  clientPhone,
  companyName,
  projectTotal,
}: {
  open: boolean;
  onClose: () => void;
  invoice: InvoiceView | null;
  clientName: string;
  clientEmail: string | null;
  clientPhone: string | null;
  companyName: string;
  projectTotal: number;
}) {
  const [to, setTo] = useState(clientEmail ?? "");
  const [subject, setSubject] = useState(
    invoice ? defaultEmailSubject(invoice, companyName) : "",
  );
  const [body, setBody] = useState(
    invoice
      ? defaultEmailBody(invoice, clientName, companyName, projectTotal)
      : "",
  );
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    (prev, formData) =>
      sendInvoiceEmail(
        invoice!.id,
        String(formData.get("to") ?? ""),
        String(formData.get("subject") ?? ""),
        String(formData.get("body") ?? ""),
      ),
    undefined,
  );
  const handled = useRef<ActionState>(undefined);

  useEffect(() => {
    if (!state || state === handled.current) return;
    handled.current = state;
    if (state.ok) {
      toast.success(state.message ?? "Sent.");
      onClose();
    } else if (state.error) {
      toast.error(state.error);
    }
  }, [state, onClose]);

  if (!invoice) return null;

  const isQuotation = invoice.kind === "quotation";
  const digits = (clientPhone || "").replace(/\D/g, "");
  const waNumber = digits.length === 10 ? `91${digits}` : digits;
  const waText = encodeURIComponent(
    isQuotation
      ? `Hi ${clientName}, your quotation ${invoice.reference ?? ""} for ${formatMoney(
          invoice.amount,
          invoice.currency,
        )} is ready. — ${companyName}`
      : `Hi ${clientName}, your invoice ${invoice.reference ?? ""} for ${formatMoney(
          invoice.amount,
          invoice.currency,
        )} is attached. ${
          invoice.status === "paid"
            ? "Paid in full."
            : `Due: ${invoice.dueDate ? formatDate(invoice.dueDate) : "—"}.`
        } — ${companyName}`,
  );
  const waUrl = waNumber
    ? `https://wa.me/${waNumber}?text=${waText}`
    : `https://wa.me/?text=${waText}`;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isQuotation ? "Send quotation" : "Send invoice"}
      size="md"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <DownloadInvoiceButton
            invoiceId={invoice.id}
            clientName={clientName}
            label={isQuotation ? "Download quotation" : "Download PDF"}
          />
          <a
            href={`/api/invoices/${invoice.id}/pdf`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-2 px-3 py-1.5 text-[12px] font-medium hover:bg-surface"
          >
            View PDF
          </a>
          <a
            href={waUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] px-3 py-1.5 text-[12px] font-medium text-white hover:opacity-90"
          >
            Send via WhatsApp
          </a>
        </div>
        <p className="text-[11px] text-muted-foreground">
          The first download asks for a folder (for example “Akvora clients
          invoice”) and remembers it. WhatsApp opens a prefilled message —
          download the PDF above and attach it in the chat. Email below sends
          the PDF automatically.
        </p>

        <form action={formAction} className="space-y-3 border-t border-border pt-3">
          {state?.error ? (
            <div className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2.5 text-[12px] text-danger">
              {state.error}
            </div>
          ) : null}
          <Field label="To" htmlFor="to">
            <Input
              id="to"
              name="to"
              type="email"
              value={to}
              onChange={(event) => setTo(event.target.value)}
              required
            />
          </Field>
          <Field label="Subject" htmlFor="subject">
            <Input
              id="subject"
              name="subject"
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
            />
          </Field>
          <Field label="Message" htmlFor="body">
            <Textarea
              id="body"
              name="body"
              value={body}
              onChange={(event) => setBody(event.target.value)}
              className="min-h-24"
            />
          </Field>
          <div className="flex justify-end">
            <Button type="submit" disabled={pending}>
              {pending ? "Sending…" : "Send email with PDF"}
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
