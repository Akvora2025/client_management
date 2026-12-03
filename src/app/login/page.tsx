import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AuthShell } from "@/components/auth/auth-shell";
import { DatabaseNotice } from "@/components/auth/db-notice";
import { LoginForm } from "@/components/auth/login-form";
import { countUsers } from "@/lib/auth";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const hasDatabase = Boolean(process.env.DATABASE_URL);

  if (hasDatabase) {
    const session = await getSession();
    if (session) redirect("/dashboard");
  }

  let hasUsers = true;

  if (hasDatabase) {
    try {
      hasUsers = (await countUsers()) > 0;
    } catch {
      hasUsers = true;
    }
  }

  return (
    <AuthShell
      title="Welcome back"
      description={
        hasDatabase
          ? "Sign in to manage your clients, platforms and credentials."
          : "Connect your database to get started."
      }
    >
      {hasDatabase && !hasUsers ? (
        <p className="mb-4 rounded-lg border border-border bg-surface-2/60 px-3 py-2 text-center text-[12px] text-muted-foreground">
          No account exists yet. Use the setup link below.
        </p>
      ) : null}
      {hasDatabase ? <LoginForm showSetupLink={!hasUsers} /> : <DatabaseNotice />}
    </AuthShell>
  );
}
