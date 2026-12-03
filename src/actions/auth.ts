"use server";

import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";

import { logAudit } from "@/lib/audit";
import { countUsers } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { users } from "@/lib/db/schema";
import {
  checkRateLimit,
  clearRateLimit,
  recordFailedAttempt,
} from "@/lib/rate-limit";
import { createSession, deleteSession, getSession } from "@/lib/session";

export type AuthState =
  | {
      error?: string;
      fieldErrors?: Record<string, string[] | undefined>;
    }
  | undefined;

const setupSchema = z
  .object({
    name: z.string().trim().min(2, "Enter your name").max(80),
    email: z.string().trim().toLowerCase().email("Enter a valid email"),
    password: z
      .string()
      .min(8, "Use at least 8 characters")
      .max(200, "Password is too long"),
    confirm: z.string(),
  })
  .refine((data) => data.password === data.confirm, {
    message: "Passwords do not match",
    path: ["confirm"],
  });

export async function createAdmin(
  _previous: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const parsed = setupSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    confirm: formData.get("confirm"),
  });

  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const existing = await countUsers();
  if (existing > 0) {
    return { error: "An account already exists. Please sign in instead." };
  }

  const { name, email, password } = parsed.data;
  const passwordHash = await bcrypt.hash(password, 12);
  const db = getDb();

  const [user] = await db
    .insert(users)
    .values({ name, email, passwordHash })
    .returning();

  await createSession({ userId: user.id, email: user.email, name: user.name });
  await logAudit({
    actorEmail: user.email,
    action: "create",
    entity: "user",
    entityId: user.id,
    summary: `Created admin account ${user.email}`,
  });

  redirect("/dashboard");
}

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z.string().min(1, "Enter your password"),
});

export async function login(
  _previous: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const { email, password } = parsed.data;
  const limit = checkRateLimit(email);

  if (!limit.allowed) {
    const minutes = Math.max(1, Math.ceil(limit.retryAfterSeconds / 60));
    return {
      error: `Too many attempts. Try again in about ${minutes} minute${
        minutes === 1 ? "" : "s"
      }.`,
    };
  }

  const db = getDb();
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (!user) {
    recordFailedAttempt(email);
    return { error: "Invalid email or password." };
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    recordFailedAttempt(email);
    return { error: "Invalid email or password." };
  }

  clearRateLimit(email);
  await createSession({ userId: user.id, email: user.email, name: user.name });
  await logAudit({
    actorEmail: user.email,
    action: "login",
    entity: "user",
    entityId: user.id,
    summary: `Signed in`,
  });

  redirect("/dashboard");
}

export async function logout(): Promise<void> {
  const session = await getSession();
  await deleteSession();

  if (session) {
    await logAudit({
      actorEmail: session.email,
      action: "login",
      entity: "user",
      entityId: session.userId,
      summary: "Signed out",
    });
  }

  redirect("/login");
}
