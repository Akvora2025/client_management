import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AuthShell } from "@/components/auth/auth-shell";
import { DatabaseNotice } from "@/components/auth/db-notice";
import { SetupForm } from "@/components/auth/setup-form";
import { countUsers } from "@/lib/auth";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Create admin account" };
export const dynamic = "force-dynamic";

export default async function SetupPage() {
  const hasDatabase = Boolean(process.env.DATABASE_URL);

  if (hasDatabase) {
    const session = await getSession();
    if (session) redirect("/dashboard");

    try {
      if ((await countUsers()) > 0) redirect("/login");
    } catch {
      // If the database is unreachable, fall through to the setup form.
    }
  }

  return (
    <AuthShell
      title="Create your admin account"
      description={
        hasDatabase
          ? "This is a single-admin workspace. You only need to do this once."
          : "Connect your database to get started."
      }
      footer="Your passwords are encrypted before they are stored."
    >
      {hasDatabase ? <SetupForm /> : <DatabaseNotice />}
    </AuthShell>
  );
}
