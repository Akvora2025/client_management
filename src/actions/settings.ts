"use server";

import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";

import { requireSession } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { encryptSecret } from "@/lib/crypto";
import { getDb } from "@/lib/db";
import { settings, users } from "@/lib/db/schema";
import { createMailTransport, getSmtpConfig } from "@/lib/mailer";
import type { ActionState } from "@/lib/action-state";

const settingsSchema = z.object({
  appName: z.string().trim().min(1, "App name is required").max(60),
  companyName: z.string().trim().min(1, "Company name is required").max(60),
  companyEmail: z
    .union([z.string().trim().toLowerCase().email("Enter a valid email"), z.literal("")])
    .optional(),
  companyWebsite: z.string().trim().max(120).optional(),
  logoUrl: z.string().trim().max(200).optional(),
  whatsappNumber: z.string().trim().max(40).optional(),
  currency: z.string().trim().min(1).max(8),
});

export async function updateSettings(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireSession();
  const parsed = settingsSchema.safeParse({
    appName: formData.get("appName"),
    companyName: formData.get("companyName"),
    companyEmail: formData.get("companyEmail") ?? undefined,
    companyWebsite: formData.get("companyWebsite") ?? undefined,
    logoUrl: formData.get("logoUrl") ?? undefined,
    whatsappNumber: formData.get("whatsappNumber") ?? undefined,
    currency: formData.get("currency"),
  });

  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const db = getDb();
  await db
    .insert(settings)
    .values({
      id: 1,
      appName: parsed.data.appName,
      companyName: parsed.data.companyName,
      companyEmail: parsed.data.companyEmail || null,
      companyWebsite: parsed.data.companyWebsite || null,
      logoUrl: parsed.data.logoUrl || null,
      whatsappNumber: parsed.data.whatsappNumber || null,
      currency: parsed.data.currency,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: settings.id,
      set: {
        appName: parsed.data.appName,
        companyName: parsed.data.companyName,
        companyEmail: parsed.data.companyEmail || null,
        companyWebsite: parsed.data.companyWebsite || null,
        logoUrl: parsed.data.logoUrl || null,
        whatsappNumber: parsed.data.whatsappNumber || null,
        currency: parsed.data.currency,
        updatedAt: new Date(),
      },
    });

  revalidateTag?.("settings", { expire: 0 });
  revalidatePath("/settings");
  revalidatePath("/dashboard");
  revalidatePath("/clients");
  await logAudit({
    actorEmail: session.email,
    action: "update",
    entity: "settings",
    entityId: "1",
    summary: "Updated workspace settings",
  });

  return { ok: true, message: "Settings saved." };
}

const emailSettingsSchema = z.object({
  smtpHost: z.string().trim().max(200).optional(),
  smtpPort: z.coerce.number().int().min(1).max(65535).default(587),
  smtpUser: z.string().trim().max(200).optional(),
  smtpFrom: z
    .union([
      z.string().trim().toLowerCase().email("Enter a valid from-address"),
      z.literal(""),
    ])
    .optional(),
  smtpPassword: z.string().max(200).optional(),
});

export async function updateEmailSettings(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireSession();
  const parsed = emailSettingsSchema.safeParse({
    smtpHost: formData.get("smtpHost") ?? "",
    smtpPort: formData.get("smtpPort") ?? 587,
    smtpUser: formData.get("smtpUser") ?? "",
    smtpFrom: formData.get("smtpFrom") ?? "",
    smtpPassword: formData.get("smtpPassword") ?? "",
  });

  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const db = getDb();
  await getSettingsRow();

  const data = parsed.data;
  const host = data.smtpHost || null;
  const user = data.smtpUser || null;

  let passFields: {
    smtpPassCipher?: string | null;
    smtpPassIv?: string | null;
    smtpPassTag?: string | null;
  } = {};

  if (data.smtpPassword) {
    const encrypted = encryptSecret(data.smtpPassword);
    passFields = {
      smtpPassCipher: encrypted.cipher,
      smtpPassIv: encrypted.iv,
      smtpPassTag: encrypted.tag,
    };
  }

  // Removing both host and user clears the saved password too.
  if (!host && !user) {
    passFields = {
      smtpPassCipher: null,
      smtpPassIv: null,
      smtpPassTag: null,
    };
  }

  await db
    .update(settings)
    .set({
      smtpHost: host,
      smtpPort: data.smtpPort,
      smtpUser: user,
      smtpFrom: data.smtpFrom || null,
      ...passFields,
      updatedAt: new Date(),
    })
    .where(eq(settings.id, 1));

  revalidateTag?.("settings", { expire: 0 });
  revalidatePath("/settings");

  await logAudit({
    actorEmail: session.email,
    action: "update",
    entity: "settings",
    entityId: "1",
    summary: "Updated email delivery settings",
  });

  return { ok: true, message: "Email settings saved." };
}

async function getSettingsRow() {
  const db = getDb();
  const [row] = await db
    .select({ id: settings.id })
    .from(settings)
    .where(eq(settings.id, 1))
    .limit(1);
  if (row) return row;
  const [created] = await db
    .insert(settings)
    .values({ id: 1 })
    .onConflictDoNothing()
    .returning({ id: settings.id });
  return created ?? { id: 1 };
}

export async function sendTestEmail(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireSession();
  const to = String(formData.get("to") ?? "").trim();

  if (!to) {
    return { fieldErrors: { to: ["Enter a recipient email"] } };
  }

  const config = await getSmtpConfig();
  if (!config) {
    return {
      error:
        "Email is not configured yet. Fill in the SMTP fields above and save first.",
    };
  }

  try {
    const transporter = createMailTransport(config);
    await transporter.sendMail({
      from: config.from,
      to,
      subject: "Akvora email test",
      text: "This is a test email from Akvora. Invoice emails are configured correctly.",
    });

    await logAudit({
      actorEmail: session.email,
      action: "send",
      entity: "settings",
      entityId: "1",
      summary: `Sent a test email to ${to}`,
    });

    return { ok: true, message: `Test email sent to ${to}.` };
  } catch (error) {
    return {
      error: `Could not send test email: ${
        error instanceof Error ? error.message : "unknown error"
      }`,
    };
  }
}

const passwordSchema = z
  .object({
    current: z.string().min(1, "Enter your current password"),
    next: z.string().min(8, "Use at least 8 characters").max(200),
    confirm: z.string(),
  })
  .refine((data) => data.next === data.confirm, {
    message: "Passwords do not match",
    path: ["confirm"],
  });

export async function changePassword(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requireSession();
  const parsed = passwordSchema.safeParse({
    current: formData.get("current"),
    next: formData.get("next"),
    confirm: formData.get("confirm"),
  });

  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const db = getDb();
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, session.userId))
    .limit(1);

  if (!user) return { error: "Account not found." };

  const valid = await bcrypt.compare(parsed.data.current, user.passwordHash);
  if (!valid) {
    return { fieldErrors: { current: ["Current password is incorrect"] } };
  }

  const passwordHash = await bcrypt.hash(parsed.data.next, 12);
  await db.update(users).set({ passwordHash }).where(eq(users.id, user.id));

  await logAudit({
    actorEmail: session.email,
    action: "update",
    entity: "user",
    entityId: user.id,
    summary: "Changed account password",
  });

  return { ok: true, message: "Password changed." };
}
