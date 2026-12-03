import { Database, TerminalSquare } from "lucide-react";

export function DatabaseNotice() {
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-lg border border-warning/30 bg-warning-soft px-3.5 py-3 text-[13px] text-warning">
        <Database className="mt-0.5 size-4 shrink-0" />
        <div className="space-y-1">
          <p className="font-medium">Database not connected yet</p>
          <p className="leading-relaxed opacity-90">
            Add your Postgres connection string to{" "}
            <code className="rounded bg-surface px-1 py-0.5 font-mono text-[12px]">
              .env.local
            </code>{" "}
            and restart the app.
          </p>
        </div>
      </div>

      <div className="rounded-lg border border-border bg-surface-2/60 p-3.5">
        <div className="mb-2 flex items-center gap-2 text-[12px] font-medium text-foreground">
          <TerminalSquare className="size-3.5" />
          Then create the tables
        </div>
        <pre className="overflow-x-auto rounded-md bg-surface p-3 font-mono text-[11px] leading-relaxed text-muted-foreground">
          <code>{`# in .env.local
DATABASE_URL=postgresql://...

# in the terminal
pnpm db:push`}</code>
        </pre>
      </div>
    </div>
  );
}
