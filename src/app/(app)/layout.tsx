import type { ReactNode } from "react";
import { redirect } from "next/navigation";

import { AppShell } from "@/components/app-shell";
import { getCurrentUser, requireSession } from "@/lib/auth";
import { listClientOptions } from "@/lib/queries";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: ReactNode }) {
  if (!process.env.DATABASE_URL) redirect("/login");

  await requireSession();

  const [user, settings, clients] = await Promise.all([
    getCurrentUser(),
    getSettings(),
    listClientOptions(),
  ]);

  return (
    <AppShell user={user} appName={settings.appName} clients={clients}>
      {children}
    </AppShell>
  );
}
