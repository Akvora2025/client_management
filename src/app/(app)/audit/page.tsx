import type { Metadata } from "next";
import {
  Activity,
  ArrowUpRight,
  Eye,
  LogIn,
  Pencil,
  Plus,
  Send,
  Trash2,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";

import {
  ClearActivityButton,
  DeleteActivityButton,
} from "@/components/audit/audit-actions";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listAuditLogs } from "@/lib/queries";
import { formatDateTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Activity" };
export const dynamic = "force-dynamic";

const actionMeta = {
  create: { icon: Plus, tone: "success", label: "Created" },
  update: { icon: Pencil, tone: "info", label: "Updated" },
  delete: { icon: Trash2, tone: "danger", label: "Deleted" },
  reveal: { icon: Eye, tone: "warning", label: "Revealed" },
  login: { icon: LogIn, tone: "neutral", label: "Signed in" },
  export: { icon: ArrowUpRight, tone: "primary", label: "Exported" },
  send: { icon: Send, tone: "info", label: "Sent" },
} as const;

export default async function AuditPage() {
  const logs = await listAuditLogs(200);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Activity"
        description="Every change, credential reveal and sign-in, newest first."
        actions={logs.length > 0 ? <ClearActivityButton /> : undefined}
      />

      {logs.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface">
          <EmptyState
            icon={<Activity />}
            title="No activity yet"
            description="Actions you take in the workspace will show up here."
          />
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-surface">
          <ul className="divide-y divide-border">
            {logs.map((log) => {
              const meta =
                actionMeta[log.action as keyof typeof actionMeta] ??
                actionMeta.update;
              const Icon = meta.icon;
              return (
                <li
                  key={log.id}
                  className="flex items-start gap-3 px-4 py-3 sm:px-5"
                >
                  <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-muted-foreground">
                    <Icon className="size-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-[13px] font-medium">{log.summary}</p>
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                      <Badge tone="neutral">
                        {log.entity.replace(/_/g, " ")}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {log.actorEmail || "System"} ·{" "}
                      {formatDistanceToNow(new Date(log.createdAt), {
                        addSuffix: true,
                      })}
                    </p>
                  </div>
                  <time
                    className="hidden shrink-0 text-[11px] text-muted-foreground sm:block"
                    dateTime={new Date(log.createdAt).toISOString()}
                  >
                    {formatDateTime(log.createdAt)}
                  </time>
                  <DeleteActivityButton id={log.id} />
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <p className="text-[11px] text-muted-foreground">
        Showing the latest {logs.length} event{logs.length === 1 ? "" : "s"}.
        Password reveals are logged for security.
      </p>
    </div>
  );
}
