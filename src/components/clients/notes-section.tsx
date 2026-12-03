"use client";

import {
  useActionState,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  CalendarDays,
  Mail,
  MessageSquare,
  Phone,
  Plus,
  StickyNote,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";

import { addNote, deleteNote } from "@/actions/notes";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import type { ActionState } from "@/lib/action-state";
import type { NoteView } from "@/lib/client-types";
import { NOTE_TYPES, NOTE_TYPE_LABEL } from "@/lib/constants";
import type { NoteType } from "@/lib/db/schema";
import { formatDateTime } from "@/lib/utils";

const noteIcons = {
  note: StickyNote,
  call: Phone,
  email: Mail,
  meeting: Users,
  task: MessageSquare,
} as const;

const noteTones = {
  note: "neutral",
  call: "info",
  email: "primary",
  meeting: "success",
  task: "warning",
} as const;

export function NotesSection({
  clientId,
  notes,
}: {
  clientId: string;
  notes: NoteView[];
}) {
  const [addOpen, setAddOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<NoteView | null>(null);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight">
            Notes &amp; activity
          </h2>
          <p className="text-[12px] text-muted-foreground">
            Calls, emails, meetings and everything worth remembering.
          </p>
        </div>
        <Button size="sm" onClick={() => setAddOpen(true)}>
          <Plus />
          Add note
        </Button>
      </div>

      {notes.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface">
          <EmptyState
            icon={<StickyNote />}
            title="No notes yet"
            description="Log a call, meeting or quick update so you always have context."
            action={
              <Button size="sm" onClick={() => setAddOpen(true)}>
                <Plus />
                Add note
              </Button>
            }
          />
        </div>
      ) : (
        <div className="space-y-2.5">
          {notes.map((note) => {
            const Icon = noteIcons[note.type] ?? StickyNote;
            return (
              <div
                key={note.id}
                className="group rounded-xl border border-border bg-surface p-3.5"
              >
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-muted-foreground">
                    <Icon className="size-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone={noteTones[note.type]}>
                        {NOTE_TYPE_LABEL[note.type]}
                      </Badge>
                      {note.title ? (
                        <p className="truncate text-[13px] font-medium">
                          {note.title}
                        </p>
                      ) : null}
                      <span className="ml-auto flex items-center gap-1 text-[10px] text-muted-foreground">
                        <CalendarDays className="size-3" />
                        {formatDateTime(note.occurredAt)}
                      </span>
                    </div>
                    <p className="mt-1.5 whitespace-pre-wrap text-[12px] leading-relaxed text-foreground/90">
                      {note.body}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(note)}
                    aria-label="Delete note"
                    className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground opacity-0 transition-opacity hover:bg-danger-soft hover:text-danger group-hover:opacity-100"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add note"
        description="Log an update, call, email or task."
        size="md"
      >
        <NoteForm clientId={clientId} onDone={() => setAddOpen(false)} />
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete note?"
        description="This removes the note from the client timeline."
        onConfirm={() => deleteNote(deleteTarget!.id, clientId)}
      />
    </div>
  );
}

function NoteForm({
  clientId,
  onDone,
}: {
  clientId: string;
  onDone: () => void;
}) {
  const action = useMemo(() => addNote.bind(null, clientId), [clientId]);
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    action,
    undefined,
  );
  const [type, setType] = useState<NoteType>("note");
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
            value={type}
            onChange={(event) => setType(event.target.value as NoteType)}
          >
            {NOTE_TYPES.map((item) => (
              <option key={item} value={item}>
                {NOTE_TYPE_LABEL[item]}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="When" htmlFor="occurredAt">
          <Input id="occurredAt" name="occurredAt" type="datetime-local" />
        </Field>
      </div>

      <Field label="Title" htmlFor="title" hint="Optional">
        <Input
          id="title"
          name="title"
          placeholder="Kick-off call"
          autoFocus
        />
      </Field>

      <Field
        label="Details"
        htmlFor="body"
        error={state?.fieldErrors?.body?.[0]}
      >
        <Textarea
          id="body"
          name="body"
          placeholder="What happened?"
          className="min-h-28"
          required
        />
      </Field>

      <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
        <Button type="button" variant="ghost" onClick={onDone} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Add note"}
        </Button>
      </div>
    </form>
  );
}
