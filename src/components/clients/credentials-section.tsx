"use client";

import {
  useActionState,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import {
  Copy,
  Eye,
  EyeOff,
  ExternalLink,
  KeyRound,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import {
  addCredential,
  deleteCredential,
  generatePasswordValue,
  revealCredential,
  updateCredential,
} from "@/actions/credentials";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { PasswordInput } from "@/components/ui/password-input";
import type { ActionState } from "@/lib/action-state";
import type { CredentialView } from "@/lib/client-types";
import { formatDate } from "@/lib/utils";

export function CredentialsSection({
  clientId,
  credentials,
}: {
  clientId: string;
  credentials: CredentialView[];
}) {
  const [addOpen, setAddOpen] = useState(false);
  const [editCredential, setEditCredential] =
    useState<CredentialView | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CredentialView | null>(
    null,
  );
  const [revealed, setRevealed] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const toggleReveal = (credential: CredentialView) => {
    if (revealed[credential.id]) {
      setRevealed((current) => {
        const next = { ...current };
        delete next[credential.id];
        return next;
      });
      return;
    }

    setBusyId(credential.id);
    startTransition(async () => {
      const result = await revealCredential(credential.id);
      setBusyId(null);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      setRevealed((current) => ({
        ...current,
        [credential.id]: result.password ?? "",
      }));
    });
  };

  const copyPassword = (credential: CredentialView) => {
    const existing = revealed[credential.id];
    if (existing) {
      void navigator.clipboard
        .writeText(existing)
        .then(() => toast.success("Password copied."))
        .catch(() => toast.error("Could not copy to clipboard."));
      return;
    }

    setBusyId(credential.id);
    startTransition(async () => {
      const result = await revealCredential(credential.id);
      setBusyId(null);
      if (result.error || !result.password) {
        toast.error(result.error ?? "Could not read password.");
        return;
      }
      try {
        await navigator.clipboard.writeText(result.password);
        toast.success("Password copied.");
      } catch {
        toast.error("Could not copy to clipboard.");
      }
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight">
            Credential manager
          </h2>
          <p className="text-[12px] text-muted-foreground">
            Passwords are encrypted at rest. Reveal or copy only when needed.
          </p>
        </div>
        <Button size="sm" onClick={() => setAddOpen(true)}>
          <Plus />
          Add credential
        </Button>
      </div>

      {credentials.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface">
          <EmptyState
            icon={<KeyRound />}
            title="No credentials yet"
            description="Save the platform logins you use for this client — encrypted before they touch the database."
            action={
              <Button size="sm" onClick={() => setAddOpen(true)}>
                <Plus />
                Add credential
              </Button>
            }
          />
        </div>
      ) : (
        <div className="space-y-2.5">
          {credentials.map((credential) => {
            const isRevealed = Boolean(revealed[credential.id]);
            const isBusy = busyId === credential.id;
            return (
              <div
                key={credential.id}
                className="rounded-xl border border-border bg-surface p-4"
              >
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                      <KeyRound className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium">
                        {credential.platform}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {credential.loginEmail ||
                          credential.username ||
                          "No login saved"}
                      </p>
                      {credential.url ? (
                        <a
                          href={credential.url}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                        >
                          Open platform
                          <ExternalLink className="size-3" />
                        </a>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex h-8 min-w-48 items-center justify-between gap-2 rounded-md border border-border bg-surface-2/60 px-2">
                      <span
                        className={
                          isRevealed
                            ? "select-all font-mono text-[12px]"
                            : "font-mono text-[12px] tracking-widest text-muted-foreground"
                        }
                      >
                        {isRevealed
                          ? revealed[credential.id]
                          : "••••••••••••"}
                      </span>
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => toggleReveal(credential)}
                          disabled={isBusy}
                          aria-label={isRevealed ? "Hide password" : "Reveal password"}
                          className="inline-flex size-6 items-center justify-center rounded text-muted-foreground hover:bg-surface hover:text-foreground disabled:opacity-50"
                        >
                          {isRevealed ? (
                            <EyeOff className="size-3.5" />
                          ) : (
                            <Eye className="size-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => copyPassword(credential)}
                          disabled={isBusy}
                          aria-label="Copy password"
                          className="inline-flex size-6 items-center justify-center rounded text-muted-foreground hover:bg-surface hover:text-foreground disabled:opacity-50"
                        >
                          <Copy className="size-3.5" />
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setEditCredential(credential)}
                      aria-label={`Edit ${credential.platform}`}
                      className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-surface-2 hover:text-foreground"
                    >
                      <Pencil className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(credential)}
                      aria-label={`Delete ${credential.platform}`}
                      className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-danger-soft hover:text-danger"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-2 pl-10">
                  {credential.username ? (
                    <Badge tone="neutral">User: {credential.username}</Badge>
                  ) : null}
                  {credential.lastRotatedAt ? (
                    <span className="text-[10px] text-muted-foreground">
                      Updated {formatDate(credential.lastRotatedAt)}
                    </span>
                  ) : null}
                  {credential.notes ? (
                    <span className="line-clamp-1 text-[11px] text-muted-foreground">
                      {credential.notes}
                    </span>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add credential"
        description="Stored encrypted with AES-256-GCM."
        size="md"
      >
        <CredentialForm
          clientId={clientId}
          onDone={() => setAddOpen(false)}
        />
      </Modal>

      <Modal
        open={editCredential !== null}
        onClose={() => setEditCredential(null)}
        title="Edit credential"
        description="Leave the password blank to keep the current one."
        size="md"
      >
        {editCredential ? (
          <CredentialForm
            key={editCredential.id}
            clientId={clientId}
            credential={editCredential}
            onDone={() => setEditCredential(null)}
          />
        ) : null}
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={`Delete ${deleteTarget?.platform ?? "credential"}?`}
        description="This permanently removes the saved login for this platform."
        onConfirm={() => deleteCredential(deleteTarget!.id, clientId)}
      />
    </div>
  );
}

function passwordScore(password: string): number {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 14) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/[0-9]/.test(password) && /[^a-zA-Z0-9]/.test(password)) score += 1;
  return score;
}

function CredentialForm({
  clientId,
  credential,
  onDone,
}: {
  clientId: string;
  credential?: CredentialView;
  onDone: () => void;
}) {
  const action = useMemo(
    () =>
      credential
        ? updateCredential.bind(null, credential.id, clientId)
        : addCredential.bind(null, clientId),
    [credential, clientId],
  );

  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    action,
    undefined,
  );
  const [password, setPassword] = useState("");
  const [generating, setGenerating] = useState(false);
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

  const score = passwordScore(password);
  const strengthLabel = ["Very weak", "Weak", "Fair", "Strong", "Excellent"][
    score
  ];
  const strengthTone = [
    "bg-danger",
    "bg-danger",
    "bg-warning",
    "bg-success",
    "bg-success",
  ][score];

  const generate = () => {
    setGenerating(true);
    void generatePasswordValue()
      .then((value) => {
        setPassword(value);
        toast.success("Generated a strong password.");
      })
      .catch(() => toast.error("Could not generate a password."))
      .finally(() => setGenerating(false));
  };

  return (
    <form action={formAction} className="space-y-4">
      {state?.error ? (
        <div className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2.5 text-[12px] text-danger">
          {state.error}
        </div>
      ) : null}

      <Field
        label="Platform"
        htmlFor="platform"
        error={state?.fieldErrors?.platform?.[0]}
      >
        <Input
          id="platform"
          name="platform"
          defaultValue={credential?.platform ?? ""}
          placeholder="Vercel, GoDaddy, GitHub…"
          required
          autoFocus
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Login email" htmlFor="loginEmail">
          <Input
            id="loginEmail"
            name="loginEmail"
            type="email"
            defaultValue={credential?.loginEmail ?? ""}
            placeholder="login@example.com"
          />
        </Field>
        <Field label="Username" htmlFor="username">
          <Input
            id="username"
            name="username"
            defaultValue={credential?.username ?? ""}
            placeholder="Optional"
          />
        </Field>
      </div>

      <Field
        label="Password"
        htmlFor="password"
        error={state?.fieldErrors?.password?.[0]}
        hint={credential ? "Leave blank to keep the current password." : undefined}
      >
        <div className="flex gap-2">
          <PasswordInput
            id="password"
            name="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder={credential ? "Unchanged" : "Enter or generate a password"}
            autoComplete="new-password"
          />
          <Button
            type="button"
            variant="outline"
            onClick={generate}
            disabled={generating}
            className="shrink-0"
          >
            <RefreshCw />
            Generate
          </Button>
        </div>
      </Field>

      {password ? (
        <div className="space-y-1">
          <div className="flex h-1.5 gap-1">
            {[0, 1, 2, 3].map((index) => (
              <div
                key={index}
                className={
                  index < score
                    ? `h-full flex-1 rounded-full ${strengthTone}`
                    : "h-full flex-1 rounded-full bg-surface-2"
                }
              />
            ))}
          </div>
          <p className="text-[11px] text-muted-foreground">
            Strength: {strengthLabel}
          </p>
        </div>
      ) : null}

      <Field label="Platform URL" htmlFor="url">
        <Input
          id="url"
          name="url"
          defaultValue={credential?.url ?? ""}
          placeholder="https://vercel.com/login"
        />
      </Field>

      <Field label="Notes" htmlFor="notes">
        <Textarea
          id="notes"
          name="notes"
          defaultValue={credential?.notes ?? ""}
          placeholder="2FA enabled, recovery email, plan…"
        />
      </Field>

      <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
        <Button type="button" variant="ghost" onClick={onDone} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : credential ? "Save changes" : "Save credential"}
        </Button>
      </div>
    </form>
  );
}
