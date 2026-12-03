import type { Metadata } from "next";
import {
  Download,
  FolderOpen,
  KeyRound,
  Mail,
  ShieldAlert,
  ShieldCheck,
  UserRound,
} from "lucide-react";

import { EmailSettingsForm } from "@/components/settings/email-settings-form";
import { InvoiceFolderSettings } from "@/components/settings/invoice-folder-settings";
import { PasswordForm } from "@/components/settings/password-form";
import { SettingsForm } from "@/components/settings/settings-form";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser } from "@/lib/auth";
import { getCredentialHealth } from "@/lib/queries";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const [user, settings, health] = await Promise.all([
    getCurrentUser(),
    getSettings(),
    getCredentialHealth(),
  ]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings"
        description="Workspace preferences, your account and data exports."
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Workspace</CardTitle>
            <CardDescription>
              The name and currency used across the app.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <SettingsForm
              appName={settings.appName}
              companyName={settings.companyName}
              companyEmail={settings.companyEmail}
              companyWebsite={settings.companyWebsite}
              logoUrl={settings.logoUrl}
              whatsappNumber={settings.whatsappNumber}
              currency={settings.currency}
            />
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Mail className="size-4 text-muted-foreground" />
              <CardTitle>Email delivery</CardTitle>
            </div>
            <CardDescription>
              Connect a free SMTP account so invoices can be emailed with the
              PDF attached.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <EmailSettingsForm
              smtpHost={settings.smtpHost}
              smtpPort={settings.smtpPort}
              smtpUser={settings.smtpUser}
              smtpFrom={settings.smtpFrom}
              hasPassword={Boolean(settings.smtpPassCipher)}
              defaultTestEmail={settings.companyEmail ?? user.email}
            />
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center gap-2">
              <FolderOpen className="size-4 text-muted-foreground" />
              <CardTitle>Invoice folder</CardTitle>
            </div>
            <CardDescription>
              Where downloaded invoice PDFs are saved. The browser remembers
              your choice.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <InvoiceFolderSettings />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <div>
                <CardTitle>Account</CardTitle>
                <CardDescription>
                  You are signed in as the workspace admin.
                </CardDescription>
              </div>
              <Badge tone="primary">Admin</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-2.5 rounded-lg border border-border bg-surface-2/40 px-3 py-2.5">
              <span className="flex size-8 items-center justify-center rounded-lg bg-surface text-muted-foreground">
                <UserRound className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[13px] font-medium">{user.name}</p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {user.email}
                </p>
              </div>
            </div>
            <PasswordForm />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <div>
                <CardTitle>Password health</CardTitle>
                <CardDescription>
                  Credentials that have not been rotated in six months.
                </CardDescription>
              </div>
              <span
                className={
                  health.stale > 0
                    ? "flex size-8 items-center justify-center rounded-lg bg-warning-soft text-warning"
                    : "flex size-8 items-center justify-center rounded-lg bg-success-soft text-success"
                }
              >
                {health.stale > 0 ? (
                  <ShieldAlert className="size-4" />
                ) : (
                  <ShieldCheck className="size-4" />
                )}
              </span>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-border bg-surface-2/40 px-3 py-2.5">
                <p className="text-[11px] text-muted-foreground">
                  Saved credentials
                </p>
                <p className="mt-0.5 text-lg font-semibold">{health.total}</p>
              </div>
              <div className="rounded-lg border border-border bg-surface-2/40 px-3 py-2.5">
                <p className="text-[11px] text-muted-foreground">
                  Need rotation
                </p>
                <p
                  className={
                    health.stale > 0
                      ? "mt-0.5 text-lg font-semibold text-warning"
                      : "mt-0.5 text-lg font-semibold text-success"
                  }
                >
                  {health.stale}
                </p>
              </div>
            </div>

            {health.total === 0 ? (
              <p className="text-[12px] text-muted-foreground">
                Nothing saved yet. Credentials you add on a client page will be
                tracked here.
              </p>
            ) : health.stale === 0 ? (
              <p className="text-[12px] text-muted-foreground">
                All credentials have been rotated in the last six months.
              </p>
            ) : (
              <div className="space-y-1.5">
                {health.staleItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-2 rounded-md border border-border px-2.5 py-1.5"
                  >
                    <KeyRound className="size-3.5 shrink-0 text-muted-foreground" />
                    <span className="truncate text-[12px]">{item.platform}</span>
                    <span className="ml-auto shrink-0 text-[10px] text-warning">
                      Rotate
                    </span>
                  </div>
                ))}
                {health.stale > health.staleItems.length ? (
                  <p className="text-[11px] text-muted-foreground">
                    +{health.stale - health.staleItems.length} more
                  </p>
                ) : null}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Data</CardTitle>
            <CardDescription>
              Download a copy of your workspace. Passwords stay encrypted.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            <div className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2.5">
              <div className="min-w-0">
                <p className="text-[12px] font-medium">Clients CSV</p>
                <p className="text-[11px] text-muted-foreground">
                  Name, contact, services, totals and payment status.
                </p>
              </div>
              <a
                href="/api/export/clients"
                className={buttonClass({ variant: "outline", size: "sm" })}
              >
                <Download />
                Export
              </a>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2.5">
              <div className="min-w-0">
                <p className="text-[12px] font-medium">Full JSON backup</p>
                <p className="text-[11px] text-muted-foreground">
                  Every record, including encrypted credentials.
                </p>
              </div>
              <a
                href="/api/export/backup"
                className={buttonClass({ variant: "outline", size: "sm" })}
              >
                <Download />
                Backup
              </a>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
