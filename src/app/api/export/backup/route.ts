import { desc } from "drizzle-orm";

import { logAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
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
  settings,
} from "@/lib/db/schema";
import { getSession } from "@/lib/session";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return new Response("Unauthorized", { status: 401 });
  }

  const db = getDb();

  const [
    clientRows,
    contactRows,
    serviceRows,
    assignmentRows,
    linkRows,
    credentialRows,
    invoiceRows,
    noteRows,
    settingsRows,
    auditRows,
  ] = await Promise.all([
    db.select().from(clients),
    db.select().from(contacts),
    db.select().from(services),
    db.select().from(clientServices),
    db.select().from(projectLinks),
    db.select().from(credentials),
    db.select().from(invoices),
    db.select().from(clientNotes),
    db.select().from(settings),
    db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(1000),
  ]);

  const backup = {
    exportedAt: new Date().toISOString(),
    note: "Passwords are stored encrypted. Restore the CREDENTIAL_ENCRYPTION_KEY to read them.",
    settings: settingsRows,
    clients: clientRows,
    contacts: contactRows,
    services: serviceRows,
    clientServices: assignmentRows,
    projectLinks: linkRows,
    credentials: credentialRows.map((row) => ({
      ...row,
      passwordCipher: row.passwordCipher,
      passwordIv: row.passwordIv,
      passwordTag: row.passwordTag,
    })),
    invoices: invoiceRows,
    notes: noteRows,
    auditLogs: auditRows,
  };

  const date = new Date().toISOString().slice(0, 10);

  await logAudit({
    actorEmail: session.email,
    action: "export",
    entity: "backup",
    summary: "Exported full workspace JSON backup",
  });

  return new Response(JSON.stringify(backup, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="clientdesk-backup-${date}.json"`,
    },
  });
}
