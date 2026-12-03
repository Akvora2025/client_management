"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireSession } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { decryptSecret, encryptSecret, generatePassword } from "@/lib/crypto";
import { getDb } from "@/lib/db";
import { credentials } from "@/lib/db/schema";
import { normalizeUrl } from "@/lib/utils";
import type { ActionState } from "@/lib/action-state";

const credentialSchema = z.object({
  platform: z.string().trim().min(1, "Platform is required").max(80),
  loginEmail: z.string().trim().max(160).optional(),
  username: z.string().trim().max(160).optional(),
  password: z.string().max(300).optional(),
  url: z.string().trim().max(500).optional(),
  notes: z.string().trim().max(1000).optional(),
});

function readForm(formData: FormData) {
  return credentialSchema.safeParse({
    platform: formData.get("platform"),
    loginEmail: formData.get("loginEmail") ?? undefined,
    username: formData.get("username") ?? undefined,
    password: formData.get("password") ?? undefined,
    url: formData.get("url") ?? undefined,
    notes: formData.get("notes") ?? undefined,
  });
}

export async function addCredential(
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
  if (!data.password || data.password.length === 0) {
    return { fieldErrors: { password: ["Password is required"] } };
  }

  const encrypted = encryptSecret(data.password);
  const db = getDb();

  const [row] = await db
    .insert(credentials)
    .values({
      clientId,
      platform: data.platform,
      loginEmail: data.loginEmail || null,
      username: data.username || null,
      passwordCipher: encrypted.cipher,
      passwordIv: encrypted.iv,
      passwordTag: encrypted.tag,
      url: normalizeUrl(data.url),
      notes: data.notes || null,
      lastRotatedAt: new Date(),
    })
    .returning();

  revalidatePath(`/clients/${clientId}`);
  await logAudit({
    actorEmail: session.email,
    action: "create",
    entity: "credential",
    entityId: row.id,
    summary: `Added credential for ${data.platform}`,
  });

  return { ok: true, id: row.id, message: "Credential saved." };
}

export async function updateCredential(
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

  const [existing] = await db
    .select()
    .from(credentials)
    .where(and(eq(credentials.id, id), eq(credentials.clientId, clientId)))
    .limit(1);

  if (!existing) return { error: "Credential not found." };

  const passwordFields = data.password
    ? (() => {
        const encrypted = encryptSecret(data.password as string);
        return {
          passwordCipher: encrypted.cipher,
          passwordIv: encrypted.iv,
          passwordTag: encrypted.tag,
          lastRotatedAt: new Date(),
        };
      })()
    : {};

  await db
    .update(credentials)
    .set({
      platform: data.platform,
      loginEmail: data.loginEmail || null,
      username: data.username || null,
      url: normalizeUrl(data.url),
      notes: data.notes || null,
      updatedAt: new Date(),
      ...passwordFields,
    })
    .where(and(eq(credentials.id, id), eq(credentials.clientId, clientId)));

  revalidatePath(`/clients/${clientId}`);
  await logAudit({
    actorEmail: session.email,
    action: "update",
    entity: "credential",
    entityId: id,
    summary: `Updated credential for ${data.platform}`,
  });

  return { ok: true, id, message: "Credential updated." };
}

export async function deleteCredential(
  id: string,
  clientId: string,
): Promise<ActionState> {
  const session = await requireSession();
  const db = getDb();

  const [row] = await db
    .select()
    .from(credentials)
    .where(and(eq(credentials.id, id), eq(credentials.clientId, clientId)))
    .limit(1);

  if (!row) return { error: "Credential not found." };

  await db.delete(credentials).where(eq(credentials.id, id));
  revalidatePath(`/clients/${clientId}`);
  await logAudit({
    actorEmail: session.email,
    action: "delete",
    entity: "credential",
    entityId: id,
    summary: `Deleted credential for ${row.platform}`,
  });

  return { ok: true, message: "Credential deleted." };
}

export async function revealCredential(
  id: string,
): Promise<{ password?: string; error?: string }> {
  const session = await requireSession();
  const db = getDb();

  const [row] = await db
    .select()
    .from(credentials)
    .where(eq(credentials.id, id))
    .limit(1);

  if (!row) return { error: "Credential not found." };

  try {
    const password = decryptSecret({
      cipher: row.passwordCipher,
      iv: row.passwordIv,
      tag: row.passwordTag,
    });

    await logAudit({
      actorEmail: session.email,
      action: "reveal",
      entity: "credential",
      entityId: id,
      summary: `Revealed password for ${row.platform}`,
    });

    return { password };
  } catch {
    return {
      error:
        "Could not decrypt this password. Make sure CREDENTIAL_ENCRYPTION_KEY has not changed.",
    };
  }
}

export async function generatePasswordValue(): Promise<string> {
  await requireSession();
  return generatePassword(20);
}
