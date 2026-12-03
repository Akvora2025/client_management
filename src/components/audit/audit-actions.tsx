"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";

import { clearAuditLogs, deleteAuditLog } from "@/actions/audit";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export function DeleteActivityButton({ id }: { id: string }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Delete activity entry"
        title="Delete"
        className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-danger-soft hover:text-danger"
      >
        <Trash2 className="size-3.5" />
      </button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Delete this activity entry?"
        description="It will be removed from the activity log permanently."
        onConfirm={() => deleteAuditLog(id)}
      />
    </>
  );
}

export function ClearActivityButton() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <Trash2 />
        Clear all
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Clear all activity?"
        description="Every entry in the activity log will be permanently deleted."
        confirmLabel="Clear all"
        onConfirm={() => clearAuditLogs()}
      />
    </>
  );
}
