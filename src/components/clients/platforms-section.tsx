"use client";

import {
  useActionState,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ExternalLink,
  FolderKanban,
  GitBranch,
  Globe,
  Link2,
  Pencil,
  Plus,
  Rocket,
  Server,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import { addLink, deleteLink, updateLink } from "@/actions/links";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import type { ActionState } from "@/lib/action-state";
import type { ProjectLinkView } from "@/lib/client-types";
import {
  LINK_TYPES,
  LINK_TYPE_LABEL,
  LINK_TYPE_PLACEHOLDER,
} from "@/lib/constants";
import { daysUntil, displayUrl, formatDate } from "@/lib/utils";

const typeIcons = {
  repository: GitBranch,
  deployment: Rocket,
  live_url: Globe,
  domain: Link2,
  hosting: Server,
  other: FolderKanban,
} as const;

export function PlatformsSection({
  clientId,
  links,
}: {
  clientId: string;
  links: ProjectLinkView[];
}) {
  const [addOpen, setAddOpen] = useState(false);
  const [editLink, setEditLink] = useState<ProjectLinkView | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProjectLinkView | null>(
    null,
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight">
            Platforms &amp; links
          </h2>
          <p className="text-[12px] text-muted-foreground">
            Repositories, deployments, live URLs, domains and hosting.
          </p>
        </div>
        <Button size="sm" onClick={() => setAddOpen(true)}>
          <Plus />
          Add link
        </Button>
      </div>

      {links.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface">
          <EmptyState
            icon={<Link2 />}
            title="No platforms yet"
            description="Add the GitHub repo, Vercel project, live URL, domain or hosting for this client."
            action={
              <Button size="sm" onClick={() => setAddOpen(true)}>
                <Plus />
                Add link
              </Button>
            }
          />
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {links.map((link) => {
            const Icon = typeIcons[link.type] ?? FolderKanban;
            const days = daysUntil(link.expiresOn);
            return (
              <div
                key={link.id}
                className="rounded-xl border border-border bg-surface p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                      <Icon className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium">
                        {link.label}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {link.platform || LINK_TYPE_LABEL[link.type]}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => setEditLink(link)}
                      aria-label={`Edit ${link.label}`}
                      className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-surface-2 hover:text-foreground"
                    >
                      <Pencil className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(link)}
                      aria-label={`Delete ${link.label}`}
                      className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-danger-soft hover:text-danger"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <Badge tone="neutral">{LINK_TYPE_LABEL[link.type]}</Badge>
                  {link.expiresOn ? (
                    <Badge
                      tone={
                        days !== null && days < 0
                          ? "danger"
                          : days !== null && days <= 30
                            ? "warning"
                            : "success"
                      }
                    >
                      {days !== null && days < 0
                        ? `Expired ${formatDate(link.expiresOn)}`
                        : `Expires ${formatDate(link.expiresOn)}`}
                    </Badge>
                  ) : null}
                </div>

                {link.url ? (
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 inline-flex max-w-full items-center gap-1.5 text-[12px] font-medium text-primary hover:underline"
                  >
                    <span className="truncate">{displayUrl(link.url)}</span>
                    <ExternalLink className="size-3 shrink-0" />
                  </a>
                ) : null}

                {link.notes ? (
                  <p className="mt-2 line-clamp-2 text-[12px] leading-relaxed text-muted-foreground">
                    {link.notes}
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add platform link"
        description="Keep the repo, deployment, live URL, domain and hosting in one place."
        size="md"
      >
        <LinkForm clientId={clientId} onDone={() => setAddOpen(false)} />
      </Modal>

      <Modal
        open={editLink !== null}
        onClose={() => setEditLink(null)}
        title="Edit link"
        size="md"
      >
        {editLink ? (
          <LinkForm
            key={editLink.id}
            clientId={clientId}
            link={editLink}
            onDone={() => setEditLink(null)}
          />
        ) : null}
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={`Delete ${deleteTarget?.label ?? "link"}?`}
        description="This removes the link from this client."
        onConfirm={() =>
          deleteLink(deleteTarget!.id, clientId)
        }
      />
    </div>
  );
}

function LinkForm({
  clientId,
  link,
  onDone,
}: {
  clientId: string;
  link?: ProjectLinkView;
  onDone: () => void;
}) {
  const action = useMemo(
    () =>
      link
        ? updateLink.bind(null, link.id, clientId)
        : addLink.bind(null, clientId),
    [link, clientId],
  );

  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    action,
    undefined,
  );
  const handled = useRef<ActionState>(undefined);

  useEffect(() => {
    if (!state || state === handled.current) return;
    handled.current = state;
    if (state.ok) {
      toast.success(state.message ?? "Saved.");
      onDone();
    } else if (state.error) {
      toast.error(state.error);
    }
  }, [state, onDone]);

  return (
    <form action={formAction} className="space-y-4">
      {state?.error ? (
        <div className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2.5 text-[12px] text-danger">
          {state.error}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Type" htmlFor="type">
          <Select
            id="type"
            name="type"
            defaultValue={link?.type ?? "repository"}
          >
            {LINK_TYPES.map((type) => (
              <option key={type} value={type}>
                {LINK_TYPE_LABEL[type]}
              </option>
            ))}
          </Select>
        </Field>

        <Field
          label="Platform"
          htmlFor="platform"
          hint="GitHub, Vercel, GoDaddy…"
        >
          <Input
            id="platform"
            name="platform"
            defaultValue={link?.platform ?? ""}
            placeholder="GitHub"
          />
        </Field>
      </div>

      <Field
        label="Name"
        htmlFor="label"
        error={state?.fieldErrors?.label?.[0]}
      >
        <Input
          id="label"
          name="label"
          defaultValue={link?.label ?? ""}
          placeholder="Marketing website repo"
          required
          autoFocus
        />
      </Field>

      <Field label="URL" htmlFor="url" error={state?.fieldErrors?.url?.[0]}>
        <Input
          id="url"
          name="url"
          defaultValue={link?.url ?? ""}
          placeholder={LINK_TYPE_PLACEHOLDER.repository}
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Expires on"
          htmlFor="expiresOn"
          hint="Domain or hosting renewal"
        >
          <Input
            id="expiresOn"
            name="expiresOn"
            type="date"
            defaultValue={link?.expiresOn ?? ""}
          />
        </Field>
      </div>

      <Field label="Notes" htmlFor="notes">
        <Textarea
          id="notes"
          name="notes"
          defaultValue={link?.notes ?? ""}
          placeholder="Account name, plan, anything useful…"
        />
      </Field>

      <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
        <Button type="button" variant="ghost" onClick={onDone} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : link ? "Save changes" : "Add link"}
        </Button>
      </div>
    </form>
  );
}
