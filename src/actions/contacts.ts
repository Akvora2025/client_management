"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireSession } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { contacts } from "@/lib/db/schema";
import type { ActionState } from "@/lib/action-state";

const contactSchema = z.object({
  name: z.string().trim().min(1, "Contact name is required").max(120),
  role: z.string().trim().max(80).optional(),
  phone: z.string().trim().max(40).optional(),
  email: z
    .union([z.string().trim().toLowerCase().email("Enter a valid email"), z.literal("")])
    .optional(),
});

export async function addContact(
  clientId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireSession();
  const parsed = contactSchema.safeParse({
    name: formData.get("name"),
    role: formData.get("role") ?? undefined,
    phone: formData.get("phone") ?? undefined,
    email: formData.get("email") ?? undefined,
  });

  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const data = parsed.data;
  const isPrimary = formData.get("isPrimary") === "on";
  const db = getDb();

  const insertContactQuery = db
    .insert(contacts)
    .values({
      clientId,
      name: data.name,
      role: data.role || null,
      phone: data.phone || null,
      email: data.email || null,
      isPrimary,
    })
    .returning();

  const [contact] = isPrimary
    ? (
        await db.batch([
          db
            .update(contacts)
            .set({ isPrimary: false })
            .where(eq(contacts.clientId, clientId)),
          insertContactQuery,
        ])
      )[1]
    : await insertContactQuery;

  revalidatePath(`/clients/${clientId}`);
  await logAudit({
    actorEmail: session.email,
    action: "create",
    entity: "contact",
    entityId: contact.id,
    summary: `Added contact ${contact.name}`,
  });

  return { ok: true, id: contact.id, message: "Contact added." };
}

export async function deleteContact(
  id: string,
  clientId: string,
): Promise<ActionState> {
  const session = await requireSession();
  const db = getDb();

  const [contact] = await db
    .select()
    .from(contacts)
    .where(and(eq(contacts.id, id), eq(contacts.clientId, clientId)))
    .limit(1);

  if (!contact) return { error: "Contact not found." };

  await db.delete(contacts).where(eq(contacts.id, id));
  revalidatePath(`/clients/${clientId}`);
  await logAudit({
    actorEmail: session.email,
    action: "delete",
    entity: "contact",
    entityId: id,
    summary: `Deleted contact ${contact.name}`,
  });

  return { ok: true, message: "Contact deleted." };
}
