"use client";

import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";

import { deleteClient } from "@/actions/clients";
import { ClientFormDialog } from "@/components/clients/client-form-dialog";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { ClientFormValues, ServiceOption } from "@/lib/client-types";

export function ClientHeaderActions({
  client,
  services,
  currency,
}: {
  client: ClientFormValues;
  services: ServiceOption[];
  currency: string;
}) {
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
        <Pencil />
        Edit
      </Button>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setDeleteOpen(true)}
        className="text-danger hover:bg-danger-soft hover:text-danger"
      >
        <Trash2 />
        Delete
      </Button>

      <ClientFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        client={client}
        services={services}
        currency={currency}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={`Delete ${client.name}?`}
        description="This removes the client, their services, links, credentials, invoices and notes."
        confirmLabel="Delete client"
        onConfirm={() => deleteClient(client.id)}
      />
    </div>
  );
}
