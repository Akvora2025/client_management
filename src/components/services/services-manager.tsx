"use client";

import {
  useActionState,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { Pencil, Plus, Trash2, Wrench } from "lucide-react";
import { toast } from "sonner";

import {
  createService,
  deleteService,
  updateService,
} from "@/actions/services";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Input, NumberInput, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import type { ActionState } from "@/lib/action-state";
import { formatMoney, toNumber } from "@/lib/utils";

export type ServiceRow = {
  id: string;
  name: string;
  category: string | null;
  defaultPrice: string;
  active: boolean;
  usageCount: number;
  totalBilled: number;
  clients: { id: string; name: string }[];
};

export function ServicesManager({
  services,
  currency,
  initialNew,
}: {
  services: ServiceRow[];
  currency: string;
  initialNew: boolean;
}) {
  const [createOpen, setCreateOpen] = useState(initialNew);
  const [editService, setEditService] = useState<ServiceRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ServiceRow | null>(null);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[12px] text-muted-foreground">
          {services.length} service{services.length === 1 ? "" : "s"} in your
          catalog
        </p>
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          <Plus />
          Add service
        </Button>
      </div>

      {services.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface">
          <EmptyState
            icon={<Wrench />}
            title="No services yet"
            description="Create the services you sell — websites, SEO, hosting — then assign them to clients with a price."
            action={
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus />
                Add service
              </Button>
            }
          />
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-surface">
          <Table>
            <THead>
              <TR className="hover:bg-transparent">
                <TH>Service</TH>
                <TH>Category</TH>
                <TH className="text-right">Default price</TH>
                <TH className="text-center">Clients</TH>
                <TH className="text-right">Billed</TH>
                <TH>Status</TH>
                <TH className="w-20 text-right">Actions</TH>
              </TR>
            </THead>
            <TBody>
              {services.map((service) => (
                <TR key={service.id}>
                  <TD>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium">
                        {service.name}
                      </p>
                      {service.clients.length > 0 ? (
                        <p className="truncate text-[11px] text-muted-foreground">
                          {service.clients
                            .slice(0, 3)
                            .map((client) => client.name)
                            .join(", ")}
                          {service.clients.length > 3
                            ? ` +${service.clients.length - 3}`
                            : ""}
                        </p>
                      ) : null}
                    </div>
                  </TD>
                  <TD className="text-muted-foreground">
                    {service.category || "—"}
                  </TD>
                  <TD className="whitespace-nowrap text-right font-medium">
                    {toNumber(service.defaultPrice) > 0
                      ? formatMoney(service.defaultPrice, currency)
                      : "—"}
                  </TD>
                  <TD className="text-center text-muted-foreground">
                    {service.usageCount}
                  </TD>
                  <TD className="whitespace-nowrap text-right text-muted-foreground">
                    {formatMoney(service.totalBilled, currency)}
                  </TD>
                  <TD>
                    <Badge tone={service.active ? "success" : "neutral"}>
                      {service.active ? "Active" : "Hidden"}
                    </Badge>
                  </TD>
                  <TD>
                    <div className="flex items-center justify-end gap-0.5">
                      <button
                        type="button"
                        onClick={() => setEditService(service)}
                        aria-label={`Edit ${service.name}`}
                        className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
                      >
                        <Pencil className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(service)}
                        aria-label={`Delete ${service.name}`}
                        className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-danger-soft hover:text-danger"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </div>
      )}

      <p className="text-[11px] text-muted-foreground">
        Tip: services can be renamed and repriced at any time. Existing client
        prices stay as you set them.{" "}
        <Link href="/clients" className="text-primary hover:underline">
          Go to clients
        </Link>
        .
      </p>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add service"
        description="Add something you sell, with an optional default price."
        size="md"
      >
        <ServiceForm
          currency={currency}
          onDone={() => setCreateOpen(false)}
        />
      </Modal>

      <Modal
        open={editService !== null}
        onClose={() => setEditService(null)}
        title="Edit service"
        size="md"
      >
        {editService ? (
          <ServiceForm
            key={editService.id}
            service={editService}
            currency={currency}
            onDone={() => setEditService(null)}
          />
        ) : null}
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={`Delete ${deleteTarget?.name ?? "service"}?`}
        description="Services assigned to a client cannot be deleted until they are removed there."
        onConfirm={() => deleteService(deleteTarget!.id)}
      />
    </div>
  );
}

function ServiceForm({
  service,
  currency,
  onDone,
}: {
  service?: ServiceRow;
  currency: string;
  onDone: () => void;
}) {
  const action = useMemo(
    () => (service ? updateService.bind(null, service.id) : createService),
    [service],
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

      <Field
        label="Service name"
        htmlFor="service-name"
        error={state?.fieldErrors?.name?.[0]}
      >
        <Input
          id="service-name"
          name="name"
          defaultValue={service?.name ?? ""}
          placeholder="Website design"
          required
          autoFocus
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Category" htmlFor="service-category" hint="Optional">
          <Select
            id="service-category"
            name="category"
            defaultValue={service?.category ?? ""}
          >
            <option value="">No category</option>
            {[
              "Design",
              "Development",
              "Marketing",
              "Hosting",
              "Maintenance",
              "Content",
              "Other",
            ].map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </Select>
        </Field>

        <Field
          label="Default price"
          htmlFor="service-price"
          error={state?.fieldErrors?.defaultPrice?.[0]}
        >
          <NumberInput
            id="service-price"
            name="defaultPrice"
            type="number"
            min="0"
            step="0.01"
            defaultValue={
              service && toNumber(service.defaultPrice) > 0
                ? toNumber(service.defaultPrice)
                : ""
            }
            placeholder={`Amount in ${currency}`}
          />
        </Field>
      </div>

      <label className="flex items-center gap-2 text-[12px] text-muted-foreground">
        <input
          type="checkbox"
          name="active"
          defaultChecked={service?.active ?? true}
          className="size-3.5 rounded border-border accent-[var(--primary)]"
        />
        Show this service when adding clients
      </label>

      <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
        <Button type="button" variant="ghost" onClick={onDone} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : service ? "Save changes" : "Add service"}
        </Button>
      </div>
    </form>
  );
}
