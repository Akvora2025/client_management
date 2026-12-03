"use client";

import {
  useActionState,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Check, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { createClient, updateClient } from "@/actions/clients";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, NumberInput, Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import type { ActionState } from "@/lib/action-state";
import type { ClientFormValues, ServiceOption } from "@/lib/client-types";
import {
  CLIENT_STATUSES,
  CLIENT_STATUS_LABEL,
  SERVICE_STATUSES,
  SERVICE_STATUS_LABEL,
} from "@/lib/constants";
import type { ServiceStatus } from "@/lib/db/schema";
import { formatMoney, toNumber } from "@/lib/utils";

type Line = {
  serviceId: string;
  serviceName: string;
  price: string;
  status: ServiceStatus;
  expiresOn: string;
};

export function ClientFormDialog({
  open,
  onOpenChange,
  client,
  services,
  currency,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  client?: ClientFormValues | null;
  services: ServiceOption[];
  currency: string;
}) {
  return (
    <Modal
      open={open}
      onClose={() => onOpenChange(false)}
      title={client ? "Edit client" : "Add client"}
      description={
        client
          ? "Update the client details, services and pricing."
          : "Add a new client and choose the services they bought."
      }
      size="xxl"
    >
      <ClientForm
        key={client?.id ?? "new"}
        client={client}
        services={services}
        currency={currency}
        onDone={() => onOpenChange(false)}
      />
    </Modal>
  );
}

function ClientForm({
  client,
  services,
  currency,
  onDone,
}: {
  client?: ClientFormValues | null;
  services: ServiceOption[];
  currency: string;
  onDone: () => void;
}) {
  const action = useMemo(
    () => (client ? updateClient.bind(null, client.id) : createClient),
    [client],
  );

  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    action,
    undefined,
  );

  const [lines, setLines] = useState<Line[]>(
    () =>
      client?.services.map((service) => ({
        serviceId: service.serviceId,
        serviceName: service.serviceName,
        price: toNumber(service.price) === 0 ? "" : service.price,
        status: service.status,
        expiresOn: service.expiresOn ?? "",
      })) ?? [],
  );
  const [query, setQuery] = useState("");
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

  // ---- Filter available services: active + not yet added, search-matching ----
  const available = services.filter(
    (service) =>
      service.active && !lines.some((line) => line.serviceId === service.id),
  );
  const filteredAvailable = available.filter((service) => {
    const term = query.trim().toLowerCase();
    if (!term) return true;
    return (
      service.name.toLowerCase().includes(term) ||
      (service.category ?? "").toLowerCase().includes(term)
    );
  });

  // ---- Total of currently added services ----
  const total = lines.reduce((sum, line) => sum + toNumber(line.price), 0);

  // ---- addService: append a new line, default price from service defaultPrice ----
  const addService = (service: ServiceOption) => {
    setLines((current) => [
      ...current,
      {
        serviceId: service.id,
        serviceName: service.name,
        price: toNumber(service.defaultPrice) === 0 ? "" : service.defaultPrice,
        status: "active",
        expiresOn: "",
      },
    ]);
  };

  // ---- updateLine: patch a single line ----
  const updateLine = (serviceId: string, patch: Partial<Line>) => {
    setLines((current) =>
      current.map((line) =>
        line.serviceId === serviceId ? { ...line, ...patch } : line,
      ),
    );
  };

  // ---- removeLine: filter it out ----
  const removeLine = (serviceId: string) => {
    setLines((current) =>
      current.filter((line) => line.serviceId !== serviceId),
    );
  };

  const hiddenServices = JSON.stringify(
    lines.map((line) => ({
      serviceId: line.serviceId,
      price: toNumber(line.price),
      status: line.status,
      expiresOn: line.expiresOn || null,
    })),
  );

  // Build the status options array for Select
  const statusOptions = CLIENT_STATUSES.map((status) => ({
    value: status,
    label: CLIENT_STATUS_LABEL[status],
  }));

  // Build the service status options array
  const serviceStatusOptions = SERVICE_STATUSES.map((status) => ({
    value: status,
    label: SERVICE_STATUS_LABEL[status],
  }));

  return (
    <form action={formAction} className="space-y-5">
      {state?.error ? (
        <div className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2.5 text-[12px] text-danger">
          {state.error}
        </div>
      ) : null}

      {/* Client details grid */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Client name"
          htmlFor="name"
          error={state?.fieldErrors?.name?.[0]}
          className="sm:col-span-2"
        >
          <Input
            id="name"
            name="name"
            defaultValue={client?.name ?? ""}
            placeholder="Acme Studio"
            required
            autoFocus
          />
        </Field>

        <Field label="Phone" htmlFor="phone" error={state?.fieldErrors?.phone?.[0]}>
          <Input
            id="phone"
            name="phone"
            defaultValue={client?.phone ?? ""}
            placeholder="+91 98765 43210"
          />
        </Field>

        <Field label="Email" htmlFor="email" error={state?.fieldErrors?.email?.[0]}>
          <Input
            id="email"
            name="email"
            type="email"
            defaultValue={client?.email ?? ""}
            placeholder="hello@acme.com"
          />
        </Field>

        <Field label="Location" htmlFor="location" error={state?.fieldErrors?.location?.[0]}>
          <Input
            id="location"
            name="location"
            defaultValue={client?.location ?? ""}
            placeholder="Bengaluru, India"
          />
        </Field>

        <Field label="Status" htmlFor="status">
          <Select
            id="status"
            name="status"
            defaultValue={client?.status ?? "active"}
          >
            {statusOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </Select>
        </Field>

        <Field
          label="Tags"
          htmlFor="tags"
          hint="Comma separated, e.g. VIP, retainer"
          className="sm:col-span-2"
        >
          <Input
            id="tags"
            name="tags"
            defaultValue={client?.tags.join(", ") ?? ""}
            placeholder="VIP, retainer"
          />
        </Field>
      </div>

      {/* Services area */}
      <div className="space-y-3 rounded-xl border border-border bg-surface-2/20 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[13px] font-semibold">Services</p>
            <p className="text-[11px] text-muted-foreground">
              Add services from the left, then set the price and expiry on the
              right.
            </p>
          </div>
          <Badge tone="primary">{formatMoney(total, currency)}</Badge>
        </div>

        {/* ---- Search box + filter --- */}
        <div className="grid gap-3 mb-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search services…"
              className="h-8 pl-8 text-[12px]"
            />
          </div>

          {/* Available services: search-matching grid cards --- */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredAvailable.map((service) => (
              <div
                key={service.id}
                className="rounded-lg border border-border bg-surface p-3 flex flex-col sm:flex-row gap-2 hover:bg-surface-2 transition-colors cursor-pointer"
                onClick={() => addService(service)}
                role="button"
                tabIndex={0}
                aria-label={`Add ${service.name} service`}
              >
                <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-surface-2 text-muted-foreground">
                  <Search className="size-3.5" />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="truncate text-[12px] font-medium">{service.name}</p>
                  <p className="text-[10px] text-muted-foreground">
                    {service.category || "Uncategorised"}
                  </p>
                </div>
                <span className="flex size-5 shrink-0 items-center justify-center rounded-md border border-border text-muted-foreground">
                  <Plus className="size-3" />
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Added services section */}
        {lines.length > 0 ? (
          <div className="space-y-4">{lines.map((line) => (
            <div
              key={line.serviceId}
              className="rounded-md border border-border bg-surface-2/40 p-3 flex items-center gap-3 self-center"
            >
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-success-soft text-success">
                <Check className="size-3" />
              </span>
              <p className="flex-1 truncate text-[12px] font-medium">{line.serviceName}</p>

              <div className="flex gap-2 text-sm">
                <span>
                  <label className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Price</label>
                  <NumberInput
                    type="number"
                    min="0"
                    step="0.01"
                    value={line.price}
                    onChange={(event) =>
                      updateLine(line.serviceId, { price: event.target.value })
                    }
                    className="h-8 w-24"
                    placeholder="0"
                  />
                </span>
                <span>
                  <label className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Status</label>
                  <Select
                    value={line.status}
                    onChange={(event) =>
                      updateLine(line.serviceId, {
                        status: event.target.value as ServiceStatus,
                      })
                    }
                    className="h-8"
                  >
                    {serviceStatusOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </Select>
                </span>
                {line.expiresOn ? (
                  <span>
                    <label className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Expires</label>
                    <Input
                      type="date"
                      value={line.expiresOn}
                      onChange={(event) =>
                        updateLine(line.serviceId, { expiresOn: event.target.value })
                      }
                      className="h-8 w-32"
                    />
                  </span>
                ) : (
                  <span>
                    <label className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Expires</label>
                    <Input
                      type="date"
                      value=""
                      onChange={(event) =>
                        updateLine(line.serviceId, { expiresOn: event.target.value })
                      }
                      className="h-8 w-32 placeholder-gray-400"
                    />
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => removeLine(line.serviceId)}
                className="ml-auto inline-flex size-5 items-center justify-center rounded-md text-muted-foreground hover:bg-danger-soft hover:text-danger"
                aria-label={`Remove ${line.serviceName}`}
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          ))}</div>
        ) : (
          <div className="rounded-md border border-dashed border-border px-3 py-6 text-center">
            <p className="text-[12px] font-medium">No services selected</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Add services from the list on the left.
            </p>
          </div>
        )}

        <div className="mt-2 flex items-center justify-between border-t border-border pt-2 text-[12px]">
          <span className="text-muted-foreground">Client total</span>
          <span className="font-semibold">{formatMoney(total, currency)}</span>
        </div>
      </div>

      <input type="hidden" name="services" value={hiddenServices} />

      <Field label="Notes" htmlFor="notes" error={state?.fieldErrors?.notes?.[0]}>
        <Textarea
          id="notes"
          name="notes"
          defaultValue={client?.notes ?? ""}
          placeholder="Anything worth remembering about this client…"
        />
      </Field>

      <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
        <Button type="button" variant="ghost" onClick={onDone} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : client ? "Save changes" : "Add client"}
        </Button>
      </div>
    </form>
  );
}