"use client";

import {
  useActionState,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Mail, Phone, Plus, Trash2, UserRound } from "lucide-react";
import { toast } from "sonner";

import { addContact, deleteContact } from "@/actions/contacts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field, Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import type { ActionState } from "@/lib/action-state";
import type { ContactView } from "@/lib/client-types";

export function ContactsSection({
  clientId,
  contacts,
}: {
  clientId: string;
  contacts: ContactView[];
}) {
  const [addOpen, setAddOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ContactView | null>(null);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight">Contacts</h2>
          <p className="text-[12px] text-muted-foreground">
            The people you actually talk to on this account.
          </p>
        </div>
        <Button size="sm" onClick={() => setAddOpen(true)}>
          <Plus />
          Add contact
        </Button>
      </div>

      {contacts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-surface px-4 py-8 text-center">
          <UserRound className="mx-auto size-5 text-muted-foreground" />
          <p className="mt-2 text-[13px] font-medium">No extra contacts</p>
          <p className="mt-0.5 text-[12px] text-muted-foreground">
            Add a second person in case the main contact is unavailable.
          </p>
        </div>
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2">
          {contacts.map((contact) => (
            <div
              key={contact.id}
              className="group rounded-xl border border-border bg-surface p-3.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-start gap-2.5">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-muted-foreground">
                    <UserRound className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-[13px] font-medium">
                        {contact.name}
                      </p>
                      {contact.isPrimary ? (
                        <Badge tone="primary">Primary</Badge>
                      ) : null}
                    </div>
                    {contact.role ? (
                      <p className="truncate text-[11px] text-muted-foreground">
                        {contact.role}
                      </p>
                    ) : null}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(contact)}
                  aria-label={`Delete ${contact.name}`}
                  className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground opacity-0 transition-opacity hover:bg-danger-soft hover:text-danger group-hover:opacity-100"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>

              <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 pl-10">
                {contact.email ? (
                  <a
                    href={`mailto:${contact.email}`}
                    className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
                  >
                    <Mail className="size-3" />
                    {contact.email}
                  </a>
                ) : null}
                {contact.phone ? (
                  <a
                    href={`tel:${contact.phone}`}
                    className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
                  >
                    <Phone className="size-3" />
                    {contact.phone}
                  </a>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add contact"
        size="md"
      >
        <ContactForm clientId={clientId} onDone={() => setAddOpen(false)} />
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={`Delete ${deleteTarget?.name ?? "contact"}?`}
        description="This removes the contact from this client."
        onConfirm={() => deleteContact(deleteTarget!.id, clientId)}
      />
    </div>
  );
}

function ContactForm({
  clientId,
  onDone,
}: {
  clientId: string;
  onDone: () => void;
}) {
  const action = useMemo(() => addContact.bind(null, clientId), [clientId]);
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

      <Field
        label="Name"
        htmlFor="contact-name"
        error={state?.fieldErrors?.name?.[0]}
      >
        <Input
          id="contact-name"
          name="name"
          placeholder="Priya Sharma"
          required
          autoFocus
        />
      </Field>

      <Field label="Role" htmlFor="contact-role">
        <Input
          id="contact-role"
          name="role"
          placeholder="Marketing lead"
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Email"
          htmlFor="contact-email"
          error={state?.fieldErrors?.email?.[0]}
        >
          <Input
            id="contact-email"
            name="email"
            type="email"
            placeholder="priya@acme.com"
          />
        </Field>
        <Field label="Phone" htmlFor="contact-phone">
          <Input
            id="contact-phone"
            name="phone"
            placeholder="+91 98765 43210"
          />
        </Field>
      </div>

      <label className="flex items-center gap-2 text-[12px] text-muted-foreground">
        <input
          type="checkbox"
          name="isPrimary"
          className="size-3.5 rounded border-border accent-[var(--primary)]"
        />
        Make this the primary contact
      </label>

      <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
        <Button type="button" variant="ghost" onClick={onDone} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Add contact"}
        </Button>
      </div>
    </form>
  );
}
