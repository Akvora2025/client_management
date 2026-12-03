import "server-only";

import { getDb } from "./db";
import { auditLogs } from "./db/schema";

type AuditInput = {
  actorEmail?: string | null;
  action: "create" | "update" | "delete" | "reveal" | "login" | "export" | "send";
  entity: string;
  entityId?: string | null;
  summary: string;
};

export async function logAudit(input: AuditInput): Promise<void> {
  try {
    await getDb().insert(auditLogs).values({
      actorEmail: input.actorEmail ?? null,
      action: input.action,
      entity: input.entity,
      entityId: input.entityId ?? null,
      summary: input.summary,
    });
  } catch (error) {
    // Audit failures must never break the user's action.
    console.error("Failed to write audit log", error);
  }
}
