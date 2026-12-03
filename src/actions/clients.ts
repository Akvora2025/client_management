"use server";

import { eq } from "drizzle-orm";
import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireSession } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { clients, clientServices } from "@/lib/db/schema";
import type { ActionState } from "@/lib/action-state";

const serviceLineSchema = z.object({
  serviceId: z.string().uuid(),
  price: z.coerce.number().min(0).max(1_000_000_000),
  status: z.enum(["active", "completed", "paused"]).default("active"),
  expiresOn: z.string().nullable().optional(),
});

const clientSchema = z.object({
  name: z.string().trim().min(1, "Client name is required").max(120),
  phone: z.string().trim().max(40).optional(),
  email: z
    .union([z.string().trim().toLowerCase().email("Enter a valid email"), z.literal("")])
    .optional(),
  location: z.string().trim().max(160).optional(),
  notes: z.string().trim().max(4000).optional(),
  status: z
    .enum(["lead", "active", "paused", "completed", "archived"])
    .default("active"),
  tags: z.string().optional(),
});

function parseServices(raw: FormDataEntryValue | null): {
  ok: boolean;
  data: z.infer<typeof serviceLineSchema>[];
} {
  if (typeof raw !== "string" || !raw.trim()) {
    return { ok: true, data: [] };
  }

  try {
    const parsed = z.array(serviceLineSchema).safeParse(JSON.parse(raw));
    if (!parsed.success) return { ok: false, data: [] };
    return { ok: true, data: parsed.data };
  } catch {
    return { ok: false, data: [] };
  }
}

function parseTags(raw: string | undefined): string[] {
  if (!raw) return [];
  return [
    ...new Set(
      raw
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean)
        .slice(0, 12),
    ),
  ];
}

export async function createClient(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireSession();

  const parsed = clientSchema.safeParse({
    name: formData.get("name"),
    phone: formData.get("phone") ?? undefined,
    email: formData.get("email") ?? undefined,
    location: formData.get("location") ?? undefined,
    notes: formData.get("notes") ?? undefined,
    status: formData.get("status") ?? "active",
    tags: formData.get("tags") ?? undefined,
  });

  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const services = parseServices(formData.get("services"));
  if (!services.ok) {
    return { error: "One or more services are invalid. Please try again." };
  }

  const db = getDb();
  const data = parsed.data;

  const [client] = await db
    .insert(clients)
    .values({
      name: data.name,
      phone: data.phone || null,
      email: data.email || null,
      location: data.location || null,
      notes: data.notes || null,
      status: data.status,
      tags: parseTags(data.tags),
    })
    .returning();

  if (services.data.length > 0) {
    await db.insert(clientServices).values(
      services.data.map((line) => ({
        clientId: client.id,
        serviceId: line.serviceId,
        price: String(line.price),
        status: line.status,
        expiresOn: line.expiresOn || null,
      })),
    );
  }

  revalidateTag?.("client-options", { expire: 0 });
  revalidatePath("/clients");
  revalidatePath("/dashboard");
  await logAudit({
    actorEmail: session.email,
    action: "create",
    entity: "client",
    entityId: client.id,
    summary: `Added client ${client.name}`,
  });

  return { ok: true, id: client.id, message: "Client added." };
}

export async function updateClient(
  id: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireSession();

  const parsed = clientSchema.safeParse({
    name: formData.get("name"),
    phone: formData.get("phone") ?? undefined,
    email: formData.get("email") ?? undefined,
    location: formData.get("location") ?? undefined,
    notes: formData.get("notes") ?? undefined,
    status: formData.get("status") ?? "active",
    tags: formData.get("tags") ?? undefined,
  });

  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const services = parseServices(formData.get("services"));
  if (!services.ok) {
    return { error: "One or more services are invalid. Please try again." };
  }

  const db = getDb();
  const data = parsed.data;

  const [existing] = await db
    .select()
    .from(clients)
    .where(eq(clients.id, id))
    .limit(1);

  if (!existing) return { error: "Client not found." };

  const updateQuery = db
    .update(clients)
    .set({
      name: data.name,
      phone: data.phone || null,
      email: data.email || null,
      location: data.location || null,
      notes: data.notes || null,
      status: data.status,
      tags: parseTags(data.tags),
      updatedAt: new Date(),
    })
    .where(eq(clients.id, id));

  const deleteServicesQuery = db
    .delete(clientServices)
    .where(eq(clientServices.clientId, id));

  if (services.data.length > 0) {
    const insertServicesQuery = db.insert(clientServices).values(
      services.data.map((line) => ({
        clientId: id,
        serviceId: line.serviceId,
        price: String(line.price),
        status: line.status,
        expiresOn: line.expiresOn || null,
      })),
    );
    await db.batch([updateQuery, deleteServicesQuery, insertServicesQuery]);
  } else {
    await db.batch([updateQuery, deleteServicesQuery]);
  }

  revalidateTag?.("client-options", { expire: 0 });
  revalidatePath("/clients");
  revalidatePath(`/clients/${id}`);
  revalidatePath("/dashboard");
  await logAudit({
    actorEmail: session.email,
    action: "update",
    entity: "client",
    entityId: id,
    summary: `Updated client ${data.name}`,
  });

  return { ok: true, id, message: "Client updated." };
}

export async function updateClientStatus(
  id: string,
  status: "lead" | "active" | "paused" | "completed" | "archived",
): Promise<ActionState> {
  const session = await requireSession();
  const db = getDb();

  const [client] = await db
    .update(clients)
    .set({ status, updatedAt: new Date() })
    .where(eq(clients.id, id))
    .returning();

  if (!client) return { error: "Client not found." };

  revalidateTag?.("client-options", { expire: 0 });
  revalidatePath("/clients");
  revalidatePath(`/clients/${id}`);
  revalidatePath("/dashboard");
  await logAudit({
    actorEmail: session.email,
    action: "update",
    entity: "client",
    entityId: id,
    summary: `Changed status of ${client.name} to ${status}`,
  });

  return { ok: true, message: "Status updated." };
}

export async function deleteClient(id: string): Promise<void> {
  const session = await requireSession();
  const db = getDb();

  const [client] = await db
    .select()
    .from(clients)
    .where(eq(clients.id, id))
    .limit(1);

  if (client) {
    await db.delete(clients).where(eq(clients.id, id));
    await logAudit({
      actorEmail: session.email,
      action: "delete",
      entity: "client",
      entityId: id,
      summary: `Deleted client ${client.name}`,
    });
  }

  revalidateTag?.("client-options", { expire: 0 });
  revalidatePath("/clients");
  revalidatePath("/dashboard");
  redirect("/clients");
}
