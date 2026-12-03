import { logAudit } from "@/lib/audit";
import { getSession } from "@/lib/session";
import { listClients } from "@/lib/queries";

function escape(value: unknown): string {
  const text = value === null || value === undefined ? "" : String(value);
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export async function GET() {
  const session = await getSession();
  if (!session) {
    return new Response("Unauthorized", { status: 401 });
  }

  const clients = await listClients();
  const header = [
    "Name",
    "Phone",
    "Email",
    "Location",
    "Status",
    "Tags",
    "Services",
    "Total Project Value",
    "Paid",
    "Outstanding",
    "Created",
  ];

  const rows = clients.map((client) => {
    const services = client.clientServices
      .map((item) => `${item.service.name} (${Number(item.price)})`)
      .join("; ");
    const total = client.clientServices.reduce(
      (sum, item) => sum + Number(item.price),
      0,
    );
    const paid =
      client.invoices
        .filter((invoice) => invoice.kind === "invoice" && invoice.status === "paid")
        .reduce((sum, invoice) => sum + Number(invoice.amount), 0) +
      client.invoices
        .filter((invoice) => invoice.kind === "invoice")
        .reduce(
          (sum, invoice) => sum + Number(invoice.advancePaid ?? 0),
          0,
        );
    const outstanding = Math.max(0, total - paid);

    return [
      client.name,
      client.phone,
      client.email,
      client.location,
      client.status,
      client.tags.join(", "),
      services,
      total.toFixed(2),
      paid.toFixed(2),
      outstanding.toFixed(2),
      client.createdAt.toISOString().slice(0, 10),
    ];
  });

  const csv = [header, ...rows]
    .map((row) => row.map(escape).join(","))
    .join("\r\n");

  const date = new Date().toISOString().slice(0, 10);

  await logAudit({
    actorEmail: session.email,
    action: "export",
    entity: "client",
    summary: `Exported ${clients.length} client${clients.length === 1 ? "" : "s"} to CSV`,
  });

  return new Response(`\uFEFF${csv}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="clients-${date}.csv"`,
    },
  });
}
