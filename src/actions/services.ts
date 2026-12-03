"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireSession } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { clientServices, services } from "@/lib/db/schema";
import type { ActionState } from "@/lib/action-state";

const serviceSchema = z.object({
  name: z.string().trim().min(1, "Service name is required").max(80),
  category: z.string().trim().max(60).optional(),
  defaultPrice: z.coerce.number().min(0).max(1_000_000_000),
});

function readForm(formData: FormData) {
  return serviceSchema.safeParse({
    name: formData.get("name"),
    category: formData.get("category") ?? undefined,
    defaultPrice: formData.get("defaultPrice") ?? 0,
  });
}

export async function createService(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireSession();
  const parsed = readForm(formData);
  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const db = getDb();
  const active = formData.get("active") === "on";
  const data = parsed.data;

  try {
    const [service] = await db
      .insert(services)
      .values({
        name: data.name,
        category: data.category || null,
        defaultPrice: String(data.defaultPrice),
        active,
      })
      .returning();

    revalidatePath("/services");
    revalidatePath("/clients");
    await logAudit({
      actorEmail: session.email,
      action: "create",
      entity: "service",
      entityId: service.id,
      summary: `Added service ${service.name}`,
    });

    return { ok: true, id: service.id, message: "Service added." };
  } catch {
    return { error: "A service with this name already exists." };
  }
}

export async function updateService(
  id: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireSession();
  const parsed = readForm(formData);
  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const db = getDb();
  const active = formData.get("active") === "on";
  const data = parsed.data;

  try {
    const [service] = await db
      .update(services)
      .set({
        name: data.name,
        category: data.category || null,
        defaultPrice: String(data.defaultPrice),
        active,
      })
      .where(eq(services.id, id))
      .returning();

    if (!service) return { error: "Service not found." };

    revalidatePath("/services");
    revalidatePath("/clients");
    await logAudit({
      actorEmail: session.email,
      action: "update",
      entity: "service",
      entityId: id,
      summary: `Updated service ${service.name}`,
    });

    return { ok: true, id, message: "Service updated." };
  } catch {
    return { error: "A service with this name already exists." };
  }
}

export async function deleteService(id: string): Promise<ActionState> {
  const session = await requireSession();
  const db = getDb();

  const [service] = await db
    .select()
    .from(services)
    .where(eq(services.id, id))
    .limit(1);

  if (!service) return { error: "Service not found." };

  const usage = await db
    .select({ id: clientServices.id })
    .from(clientServices)
    .where(eq(clientServices.serviceId, id));

  if (usage.length > 0) {
    return {
      error: `“${service.name}” is assigned to ${usage.length} client${
        usage.length === 1 ? "" : "s"
      }. Remove it there first.`,
    };
  }

  await db.delete(services).where(eq(services.id, id));
  revalidatePath("/services");
  await logAudit({
    actorEmail: session.email,
    action: "delete",
    entity: "service",
    entityId: id,
    summary: `Deleted service ${service.name}`,
  });

  return { ok: true, message: "Service deleted." };
}
