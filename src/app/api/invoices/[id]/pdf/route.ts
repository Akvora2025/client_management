import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

import { getSession } from "@/lib/session";
import { getDb } from "@/lib/db";
import { clients, clientServices, invoices } from "@/lib/db/schema";
import { getSettings } from "@/lib/settings";
import { generateInvoicePdf } from "@/lib/invoice-pdf";
import { toNumber } from "@/lib/utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { id } = await params;
  const db = getDb();

  const [invoice] = await db
    .select()
    .from(invoices)
    .where(eq(invoices.id, id))
    .limit(1);

  if (!invoice) {
    return new Response("Invoice not found", { status: 404 });
  }

  const [client] = await db
    .select()
    .from(clients)
    .where(eq(clients.id, invoice.clientId))
    .limit(1);

  if (!client) {
    return new Response("Client not found", { status: 404 });
  }

  const appSettings = await getSettings();

  // Project total for this client
  const assignments = await db
    .select({ price: clientServices.price })
    .from(clientServices)
    .where(eq(clientServices.clientId, client.id));
  const projectTotal = assignments.reduce(
    (sum, row) => sum + toNumber(row.price),
    0,
  );

  // Always regenerate so layout, advance-paid and status changes are reflected.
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
    .where(eq(invoices.id, id));

  const buffer = Buffer.from(pdfBase64, "base64");
  const download = new URL(request.url).searchParams.get("download") === "1";
  const safeName = client.name.replace(/[\\/:*?"<>|]+/g, "").trim() || "Invoice";
  const docLabel = invoice.kind === "quotation" ? "quotation" : "invoice";
  const filename = download
    ? `${safeName}.pdf`
    : `${docLabel}-${invoice.reference || id}.pdf`;
  return new NextResponse(buffer, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${filename.replace(/"/g, "")}"`,
      "Cache-Control": "private, max-age=0",
    },
  });
}
