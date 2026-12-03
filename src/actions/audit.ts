"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { requireSession } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { auditLogs } from "@/lib/db/schema";
import type { ActionState } from "@/lib/action-state";

export async function deleteAuditLog(id: string): Promise<ActionState> {
  await requireSession();
  const db = getDb();

  await db.delete(auditLogs).where(eq(auditLogs.id, id));

  revalidatePath("/audit");
  revalidatePath("/dashboard");

  return { ok: true, message: "Activity entry deleted." };
}

export async function clearAuditLogs(): Promise<ActionState> {
  await requireSession();
  const db = getDb();

  await db.delete(auditLogs);

  revalidatePath("/audit");
  revalidatePath("/dashboard");

  return { ok: true, message: "Activity cleared." };
}
