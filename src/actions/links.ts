"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireSession } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { projectLinks } from "@/lib/db/schema";
import { normalizeUrl } from "@/lib/utils";
import type { ActionState } from "@/lib/action-state";

const linkSchema = z.object({
  type: z.enum([
    "repository",
    "deployment",
    "live_url",
    "domain",
    "hosting",
    "other",
  ]),
  platform: z.string().trim().max(80).optional(),
  label: z.string().trim().min(1, "Give this link a name").max(120),
  url: z.string().trim().max(500).optional(),
  notes: z.string().trim().max(1000).optional(),
  expiresOn: z.string().optional(),
});

function readForm(formData: FormData) {
  return linkSchema.safeParse({
    type: formData.get("type") ?? "other",
    platform: formData.get("platform") ?? undefined,
    label: formData.get("label"),
    url: formData.get("url") ?? undefined,
    notes: formData.get("notes") ?? undefined,
    expiresOn: formData.get("expiresOn") ?? undefined,
  });
}

export async function addLink(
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

  const [link] = await db
    .insert(projectLinks)
    .values({
      clientId,
      type: data.type,
      platform: data.platform || null,
      label: data.label,
      url: normalizeUrl(data.url),
      notes: data.notes || null,
      expiresOn: data.expiresOn || null,
    })
    .returning();

  revalidatePath(`/clients/${clientId}`);
  revalidatePath("/dashboard");
  await logAudit({
    actorEmail: session.email,
    action: "create",
    entity: "project_link",
    entityId: link.id,
    summary: `Added ${data.type.replace("_", " ")} “${link.label}”`,
  });

  return { ok: true, id: link.id, message: "Link added." };
}

export async function updateLink(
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

  const [link] = await db
    .update(projectLinks)
    .set({
      type: data.type,
      platform: data.platform || null,
      label: data.label,
      url: normalizeUrl(data.url),
      notes: data.notes || null,
      expiresOn: data.expiresOn || null,
    })
    .where(and(eq(projectLinks.id, id), eq(projectLinks.clientId, clientId)))
    .returning();

  if (!link) return { error: "Link not found." };

  revalidatePath(`/clients/${clientId}`);
  revalidatePath("/dashboard");
  await logAudit({
    actorEmail: session.email,
    action: "update",
    entity: "project_link",
    entityId: id,
    summary: `Updated link “${link.label}”`,
  });

  return { ok: true, id, message: "Link updated." };
}

export async function deleteLink(
  id: string,
  clientId: string,
): Promise<ActionState> {
  const session = await requireSession();
  const db = getDb();

  const [link] = await db
    .select()
    .from(projectLinks)
    .where(and(eq(projectLinks.id, id), eq(projectLinks.clientId, clientId)))
    .limit(1);

  if (!link) return { error: "Link not found." };

  await db.delete(projectLinks).where(eq(projectLinks.id, id));
  revalidatePath(`/clients/${clientId}`);
  revalidatePath("/dashboard");
  await logAudit({
    actorEmail: session.email,
    action: "delete",
    entity: "project_link",
    entityId: id,
    summary: `Deleted link “${link.label}”`,
  });

  return { ok: true, message: "Link deleted." };
}
