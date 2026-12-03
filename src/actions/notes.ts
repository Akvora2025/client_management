"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireSession } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { clientNotes } from "@/lib/db/schema";
import type { ActionState } from "@/lib/action-state";

const noteSchema = z.object({
  type: z.enum(["note", "call", "email", "meeting", "task"]).default("note"),
  title: z.string().trim().max(120).optional(),
  body: z.string().trim().min(1, "Write something first").max(4000),
  occurredAt: z.string().optional(),
});

export async function addNote(
  clientId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireSession();
  const parsed = noteSchema.safeParse({
    type: formData.get("type") ?? "note",
    title: formData.get("title") ?? undefined,
    body: formData.get("body"),
    occurredAt: formData.get("occurredAt") ?? undefined,
  });

  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const data = parsed.data;
  const occurred = data.occurredAt ? new Date(data.occurredAt) : new Date();
  const db = getDb();

  const [note] = await db
    .insert(clientNotes)
    .values({
      clientId,
      type: data.type,
      title: data.title || null,
      body: data.body,
      occurredAt: Number.isNaN(occurred.getTime()) ? new Date() : occurred,
    })
    .returning();

  revalidatePath(`/clients/${clientId}`);
  await logAudit({
    actorEmail: session.email,
    action: "create",
    entity: "note",
    entityId: note.id,
    summary: `Added a ${data.type} note`,
  });

  return { ok: true, id: note.id, message: "Note added." };
}

export async function deleteNote(
  id: string,
  clientId: string,
): Promise<ActionState> {
  const session = await requireSession();
  const db = getDb();

  const [note] = await db
    .select()
    .from(clientNotes)
    .where(and(eq(clientNotes.id, id), eq(clientNotes.clientId, clientId)))
    .limit(1);

  if (!note) return { error: "Note not found." };

  await db.delete(clientNotes).where(eq(clientNotes.id, id));
  revalidatePath(`/clients/${clientId}`);
  await logAudit({
    actorEmail: session.email,
    action: "delete",
    entity: "note",
    entityId: id,
    summary: "Deleted a note",
  });

  return { ok: true, message: "Note deleted." };
}
