"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireSession } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { clients, clientServices, invoices } from "@/lib/db/schema";
import { renderInvoiceEmailHtml } from "@/lib/email-template";
import { generateInvoicePdf } from "@/lib/invoice-pdf";
import { createMailTransport, getSmtpConfig } from "@/lib/mailer";
import { getSettings } from "@/lib/settings";
import { todayISO, toNumber } from "@/lib/utils";
import type { ActionState } from "@/lib/action-state";

const itemSchema = z.object({
  serviceId: z.string().nullable().optional(),
  name: z.string().trim().min(1).max(120),
  price: z.coerce.number().min(0).max(1_000_000_000),
});

const invoiceSchema = z.object({
  kind: z.enum(["invoice", "quotation"]).default("invoice"),
  amount: z.coerce.number().min(0, "Amount must be positive").max(1_000_000_000),
  advancePaid: z.coerce.number().min(0).max(1_000_000_000).default(0),
  pendingAmount: z.coerce.number().min(0).max(1_000_000_000).default(0),
  currency: z.string().trim().min(1).max(8).default("INR"),
  status: z.enum(["paid", "pending", "partially_paid", "overdue"]).default("paid"),
  dueDate: z.string().optional(),
  paidOn: z.string().optional(),
  method: z.string().trim().max(60).optional(),
  reference: z.string().trim().max(80).optional(),
  notes: z.string().trim().max(1000).optional(),
  items: z.array(itemSchema).optional(),
});

function readForm(formData: FormData) {
  let items: z.infer<typeof itemSchema>[] = [];
  const rawItems = formData.get("items");
  if (typeof rawItems === "string" && rawItems.trim()) {
    try {
      const parsed = JSON.parse(rawItems);
      if (Array.isArray(parsed)) items = parsed;
    } catch {
      // ignore
    }
  }

  const kind = formData.get("kind") === "quotation" ? "quotation" : "invoice";

  return invoiceSchema.safeParse({
    kind,
    amount: formData.get("amount") ?? 0,
    advancePaid: formData.get("advancePaid") ?? 0,
    pendingAmount: formData.get("pendingAmount") ?? 0,
    currency: formData.get("currency") ?? "INR",
    status: formData.get("status") ?? (kind === "quotation" ? "pending" : "paid"),
    dueDate: formData.get("dueDate") ?? undefined,
    paidOn: formData.get("paidOn") ?? undefined,
    method: formData.get("method") ?? undefined,
    reference: formData.get("reference") ?? undefined,
    notes: formData.get("notes") ?? undefined,
    items,
  });
}

export async function addInvoice(
  clientId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireSession();
  const parsed = readForm(formData);
  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const data = parsed.data;
  const db = getDb();

  const projectAssignments = await db
    .select({ price: clientServices.price })
    .from(clientServices)
    .where(eq(clientServices.clientId, clientId));
  const projectTotal = projectAssignments.reduce(
    (sum, row) => sum + toNumber(row.price),
    0,
  );

  const items = (data.items ?? []).map((item) => ({
    serviceId: item.serviceId ?? null,
    name: item.name,
    price: String(item.price),
  }));

  const pendingAmount =
    data.status === "partially_paid" ? data.pendingAmount ?? 0 : 0;

  const [invoice] = await db
    .insert(invoices)
    .values({
      clientId,
      kind: data.kind,
      amount: String(data.amount),
      advancePaid: String(data.advancePaid ?? 0),
      pendingAmount: String(pendingAmount),
      currency: data.currency,
      status: data.status,
      items,
      dueDate: data.dueDate || null,
      paidOn:
        data.status === "paid" || data.status === "partially_paid"
          ? data.paidOn || todayISO()
          : null,
      method: data.method || null,
      reference: data.reference || null,
      notes: data.notes || null,
    })
    .returning();

  // Generate + store PDF
  try {
    const client = await db
      .select()
      .from(clients)
      .where(eq(clients.id, clientId))
      .limit(1);
    const settings = await getSettings();
    const pdfBytes = await generateInvoicePdf({
      kind: invoice.kind,
      reference: invoice.reference,
      amount: invoice.amount,
      advancePaid: invoice.advancePaid ?? "0",
      pendingAmount: invoice.pendingAmount ?? "0",
      currency: invoice.currency,
      status: invoice.status,
      items: invoice.items ?? [],
      dueDate: invoice.dueDate,
      paidOn: invoice.paidOn,
      method: invoice.method,
      notes: invoice.notes,
      createdAt: invoice.createdAt,
      client: {
        name: client[0]?.name ?? "Client",
        email: client[0]?.email ?? null,
        phone: client[0]?.phone ?? null,
        location: client[0]?.location ?? null,
      },
      settings,
      projectTotal,
    });
    await db
      .update(invoices)
      .set({ pdfBase64: Buffer.from(pdfBytes).toString("base64") })
      .where(eq(invoices.id, invoice.id));
  } catch {
    // PDF generation is best-effort; the invoice is still saved.
  }

  revalidatePath(`/clients/${clientId}`);
  revalidatePath("/clients");
  revalidatePath("/dashboard");
  revalidatePath("/audit");
  await logAudit({
    actorEmail: session.email,
    action: "create",
    entity: "invoice",
    entityId: invoice.id,
    summary: `Added invoice of ${data.amount} ${data.currency}`,
  });

  return { ok: true, id: invoice.id, message: "Invoice added." };
}

export async function updateInvoice(
  id: string,
  clientId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireSession();
  const parsed = readForm(formData);
  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const data = parsed.data;
  const db = getDb();

  const projectAssignments = await db
    .select({ price: clientServices.price })
    .from(clientServices)
    .where(eq(clientServices.clientId, clientId));
  const projectTotal = projectAssignments.reduce(
    (sum, row) => sum + toNumber(row.price),
    0,
  );

  const items = (data.items ?? []).map((item) => ({
    serviceId: item.serviceId ?? null,
    name: item.name,
    price: String(item.price),
  }));

  const pendingAmount =
    data.status === "partially_paid" ? data.pendingAmount ?? 0 : 0;

  const [invoice] = await db
    .update(invoices)
    .set({
      kind: data.kind,
      amount: String(data.amount),
      advancePaid: String(data.advancePaid ?? 0),
      pendingAmount: String(pendingAmount),
      currency: data.currency,
      status: data.status,
      items,
      dueDate: data.dueDate || null,
      paidOn:
        data.status === "paid" || data.status === "partially_paid"
          ? data.paidOn || todayISO()
          : null,
      method: data.method || null,
      reference: data.reference || null,
      notes: data.notes || null,
    })
    .where(and(eq(invoices.id, id), eq(invoices.clientId, clientId)))
    .returning();

  if (!invoice) return { error: "Invoice not found." };

  try {
    const client = await db
      .select()
      .from(clients)
      .where(eq(clients.id, clientId))
      .limit(1);
    const settings = await getSettings();
    const pdfBytes = await generateInvoicePdf({
      kind: invoice.kind,
      reference: invoice.reference,
      amount: invoice.amount,
      advancePaid: invoice.advancePaid ?? "0",
      pendingAmount: invoice.pendingAmount ?? "0",
      currency: invoice.currency,
      status: invoice.status,
      items: invoice.items ?? [],
      dueDate: invoice.dueDate,
      paidOn: invoice.paidOn,
      method: invoice.method,
      notes: invoice.notes,
      createdAt: invoice.createdAt,
      client: {
        name: client[0]?.name ?? "Client",
        email: client[0]?.email ?? null,
        phone: client[0]?.phone ?? null,
        location: client[0]?.location ?? null,
      },
      settings,
      projectTotal,
    });
    await db
      .update(invoices)
      .set({ pdfBase64: Buffer.from(pdfBytes).toString("base64") })
      .where(and(eq(invoices.id, id), eq(invoices.clientId, clientId)));
  } catch {
    // best-effort
  }

  revalidatePath(`/clients/${clientId}`);
  revalidatePath("/clients");
  revalidatePath("/dashboard");
  revalidatePath("/audit");
  await logAudit({
    actorEmail: session.email,
    action: "update",
    entity: "invoice",
    entityId: id,
    summary: `Updated invoice of ${data.amount} ${data.currency}`,
  });

  return { ok: true, id, message: "Invoice updated." };
}

export async function markInvoicePaid(
  id: string,
  clientId: string,
): Promise<ActionState> {
  const session = await requireSession();
  const db = getDb();

  const [invoice] = await db
    .select()
    .from(invoices)
    .where(and(eq(invoices.id, id), eq(invoices.clientId, clientId)))
    .limit(1);

  if (!invoice) return { error: "Invoice not found." };

  const itemsTotal = (invoice.items ?? []).reduce(
    (sum, item) => sum + toNumber(item.price),
    0,
  );
  const fullAmount =
    invoice.status === "partially_paid" && itemsTotal > 0
      ? String(itemsTotal)
      : invoice.amount;

  await db
    .update(invoices)
    .set({
      status: "paid",
      amount: fullAmount,
      pendingAmount: "0",
      paidOn: invoice.paidOn || todayISO(),
      pdfBase64: null,
    })
    .where(and(eq(invoices.id, id), eq(invoices.clientId, clientId)));

  revalidatePath(`/clients/${clientId}`);
  revalidatePath("/clients");
  revalidatePath("/dashboard");
  revalidatePath("/audit");

  await logAudit({
    actorEmail: session.email,
    action: "update",
    entity: "invoice",
    entityId: id,
    summary: `Marked invoice of ${invoice.amount} ${invoice.currency} as paid`,
  });

  return { ok: true, message: "Invoice marked as paid." };
}

export async function sendInvoiceEmail(
  invoiceId: string,
  to: string,
  subject: string,
  body: string,
): Promise<ActionState> {
  const session = await requireSession();
  const db = getDb();

  const [invoice] = await db
    .select()
    .from(invoices)
    .where(eq(invoices.id, invoiceId))
    .limit(1);

  if (!invoice) return { error: "Invoice not found." };

  const [client] = await db
    .select()
    .from(clients)
    .where(eq(clients.id, invoice.clientId))
    .limit(1);

  if (!client) return { error: "Client not found." };

  // Always regenerate so the attachment matches the latest invoice data.
  const appSettings = await getSettings();
  const assignments = await db
    .select({ price: clientServices.price })
    .from(clientServices)
    .where(eq(clientServices.clientId, client.id));
  const projectTotal = assignments.reduce(
    (sum, row) => sum + toNumber(row.price),
    0,
  );
  const pdfBytes = await generateInvoicePdf({
    kind: invoice.kind,
    reference: invoice.reference,
    amount: invoice.amount,
    advancePaid: invoice.advancePaid ?? "0",
    pendingAmount: invoice.pendingAmount ?? "0",
    currency: invoice.currency,
    status: invoice.status,
    items: invoice.items ?? [],
    dueDate: invoice.dueDate,
    paidOn: invoice.paidOn,
    method: invoice.method,
    notes: invoice.notes,
    createdAt: invoice.createdAt,
    client: {
      name: client.name,
      email: client.email,
      phone: client.phone,
      location: client.location,
    },
    settings: appSettings,
    projectTotal,
  });
  const pdfBase64 = Buffer.from(pdfBytes).toString("base64");
  await db
    .update(invoices)
    .set({ pdfBase64 })
    .where(eq(invoices.id, invoiceId));

  const smtp = await getSmtpConfig();

  if (!smtp) {
    return {
      error:
        "Email is not configured. Add your SMTP details in Settings → Email delivery, or set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and SMTP_FROM in .env.local.",
    };
  }

  try {
    const transporter = createMailTransport(smtp);
    const isQuotation = invoice.kind === "quotation";
    const docLabel = isQuotation ? "quotation" : "invoice";
    const reference = invoice.reference ? ` ${invoice.reference}` : "";
    const fallbackSubject = `Your ${docLabel}${reference} from ${appSettings.companyName}`;
    const textBody =
      body ||
      (isQuotation
        ? "This is your quotation for the services listed below. Please find the quotation attached."
        : "Please find your invoice attached.");
    const accentColor =
      !isQuotation && invoice.status === "paid" ? "#15803d" : "#4f46e5";
    const htmlBody = renderInvoiceEmailHtml({
      message: textBody,
      items: (invoice.items ?? []).map((item) => ({
        name: item.name,
        price: item.price,
      })),
      currency: invoice.currency,
      total: invoice.amount,
      accentColor,
      companyName: appSettings.companyName,
      companyWebsite: appSettings.companyWebsite,
    });

    await transporter.sendMail({
      from: smtp.from,
      to,
      subject: subject || fallbackSubject,
      text: textBody,
      html: htmlBody,
      attachments: [
        {
          filename: `${docLabel}-${invoice.reference || invoice.id}.pdf`,
          content: Buffer.from(pdfBase64, "base64"),
          contentType: "application/pdf",
        },
      ],
    });

    await db
      .update(invoices)
      .set({ sentAt: new Date(), sentTo: to })
      .where(eq(invoices.id, invoiceId));

    await logAudit({
      actorEmail: session.email,
      action: "send",
      entity: "invoice",
      entityId: invoiceId,
      summary: `Emailed ${docLabel} ${invoice.reference || ""} to ${to}`,
    });

    revalidatePath(`/clients/${invoice.clientId}`);
    revalidatePath("/clients");
    revalidatePath("/audit");
    return { ok: true, message: `${isQuotation ? "Quotation" : "Invoice"} emailed to ${to}.` };
  } catch (error) {
    return {
      error: `Could not send email: ${
        error instanceof Error ? error.message : "unknown error"
      }`,
    };
  }
}

export async function markInvoiceSent(
  invoiceId: string,
  to: string,
): Promise<ActionState> {
  const session = await requireSession();
  const db = getDb();

  await db
    .update(invoices)
    .set({ sentAt: new Date(), sentTo: to })
    .where(eq(invoices.id, invoiceId));

  await logAudit({
    actorEmail: session.email,
    action: "send",
    entity: "invoice",
    entityId: invoiceId,
    summary: `Marked invoice as sent to ${to}`,
  });

  return { ok: true, message: "Marked as sent." };
}

export async function deleteInvoice(
  id: string,
  clientId: string,
): Promise<ActionState> {
  const session = await requireSession();
  const db = getDb();

  const [invoice] = await db
    .select()
    .from(invoices)
    .where(and(eq(invoices.id, id), eq(invoices.clientId, clientId)))
    .limit(1);

  if (!invoice) return { error: "Invoice not found." };

  await db.delete(invoices).where(eq(invoices.id, id));
  revalidatePath(`/clients/${clientId}`);
  revalidatePath("/clients");
  revalidatePath("/dashboard");
  revalidatePath("/audit");
  await logAudit({
    actorEmail: session.email,
    action: "delete",
    entity: "invoice",
    entityId: id,
    summary: `Deleted invoice of ${invoice.amount} ${invoice.currency}`,
  });

  return { ok: true, message: "Invoice deleted." };
}
