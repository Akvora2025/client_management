"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpDown,
  Check,
  ChevronLeft,
  ChevronRight,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Trash2,
  Users,
  X,
} from "lucide-react";

import { deleteClient } from "@/actions/clients";

const ClientFormDialog = dynamic(
  () =>
    import("@/components/clients/client-form-dialog").then(
      (m) => m.ClientFormDialog,
    ),
  { ssr: false },
);
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClass } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/input";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import type {
  ClientFormValues,
  ClientRowView,
  ServiceOption,
} from "@/lib/client-types";
import {
  CLIENT_STATUS_LABEL,
  CLIENT_STATUS_TONE,
} from "@/lib/constants";
import type { ClientStatus } from "@/lib/db/schema";
import { cn, formatMoney } from "@/lib/utils";

const STATUS_DOT_COLOR: Record<ClientStatus, string> = {
  lead: "bg-info",
  active: "bg-success",
  paused: "bg-warning",
  completed: "bg-primary",
  archived: "bg-danger",
};

export function ClientsTable({
  clients,
  services,
  currency,
  initialNew,
}: {
  clients: ClientRowView[];
  services: ServiceOption[];
  currency: string;
  initialNew: boolean;
}) {
  const router = useRouter();
  const [createOpen, setCreateOpen] = useState(initialNew);
  const [editClient, setEditClient] = useState<ClientFormValues | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ClientRowView | null>(null);

  const [sortDir, setSortDir] = useState<"none" | "asc" | "desc">("none");
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  const closeCreate = () => {
    setCreateOpen(false);
    if (initialNew) router.replace("/clients");
  };

  const sortedClients = useMemo(() => {
    if (sortDir === "none") return clients;
    return [...clients].sort((a, b) =>
      sortDir === "asc"
        ? a.name.localeCompare(b.name)
        : b.name.localeCompare(a.name),
    );
  }, [clients, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sortedClients.length / rowsPerPage));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * rowsPerPage;
  const pagedClients = sortedClients.slice(startIdx, startIdx + rowsPerPage);

  const cycleSort = () => {
    setSortDir((prev) =>
      prev === "none" ? "asc" : prev === "asc" ? "desc" : "none",
    );
    setPage(1);
  };

  const showingFrom = sortedClients.length === 0 ? 0 : startIdx + 1;
  const showingTo = Math.min(startIdx + rowsPerPage, sortedClients.length);

  return (
    <>
      {sortedClients.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface">
          <EmptyState
            icon={<Users />}
            title="No clients found"
            description="Add your first client, or adjust the filters above."
            action={
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus />
                Add client
              </Button>
            }
          />
        </div>
      ) : (
        <div className="overflow-x-clip rounded-xl border border-border bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <Table
            containerClassName="w-full overflow-x-auto lg:overflow-x-clip"
            className="[&_th]:px-2.5 [&_td]:px-2.5"
          >
            <THead className="lg:sticky lg:top-28 lg:z-10 bg-surface-2 shadow-[0_1px_0_0_var(--border)] [&_th]:bg-surface-2">
              <TR className="hover:bg-transparent">
                <TH className="min-w-36">
                  <button
                    type="button"
                    onClick={cycleSort}
                    className="inline-flex items-center gap-1.5 font-medium text-muted-foreground transition-colors hover:text-foreground"
                  >
                    <span>Client</span>
                    <ArrowUpDown
                      className={cn(
                        "size-3",
                        sortDir !== "none" && "text-primary",
                      )}
                    />
                  </button>
                </TH>
                <TH className="min-w-36">Contact</TH>
                <TH className="min-w-24">Location</TH>
                <TH className="min-w-36">Services</TH>
                <TH className="text-right whitespace-nowrap">Project Value</TH>
                <TH>Payment</TH>
                <TH>Status</TH>
                <TH className="sticky right-0 z-10 w-16 bg-surface-2 text-right">
                  Actions
                </TH>
              </TR>
            </THead>
            <TBody>
              {pagedClients.map((client) => {
                const isPaid = client.outstanding <= 0;

                return (
                  <TR key={client.id}>
                    <TD>
                      <div className="flex items-center gap-2.5">
                        <Avatar name={client.name} size="sm" />
                        <div className="min-w-0">
                          <Link
                            href={`/clients/${client.id}`}
                            className="block truncate text-[13px] font-semibold text-foreground hover:text-primary hover:underline"
                          >
                            {client.name}
                          </Link>
                          {client.tags.length > 0 ? (
                            <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                              {client.tags.slice(0, 2).join(" · ")}
                            </p>
                          ) : null}
                        </div>
                      </div>
                    </TD>
                    <TD>
                      <div className="space-y-0.5 text-[12px] text-muted-foreground">
                        {client.phone ? (
                          <p className="flex items-center gap-1.5 whitespace-nowrap">
                            <Phone className="size-3 shrink-0 opacity-70" />
                            <span>{client.phone}</span>
                          </p>
                        ) : null}
                        {client.email ? (
                          <p className="flex max-w-48 items-center gap-1.5">
                            <Mail className="size-3 shrink-0 opacity-70" />
                            <span className="truncate">{client.email}</span>
                          </p>
                        ) : null}
                        {!client.phone && !client.email ? <span>—</span> : null}
                      </div>
                    </TD>
                    <TD>
                      {client.location ? (
                        <p className="flex max-w-36 items-center gap-1.5 text-[12px] text-muted-foreground">
                          <MapPin className="size-3 shrink-0 opacity-70" />
                          <span className="truncate">{client.location}</span>
                        </p>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TD>
                    <TD>
                      {client.services.length === 0 ? (
                        <span className="text-[12px] text-muted-foreground">
                          No services
                        </span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {client.services.slice(0, 2).map((service) => (
                            <Badge key={service.id} tone="default">
                              {service.serviceName}
                            </Badge>
                          ))}
                          {client.services.length > 2 ? (
                            <Badge tone="primary">
                              +{client.services.length - 2}
                            </Badge>
                          ) : null}
                        </div>
                      )}
                    </TD>
                    <TD className="whitespace-nowrap text-right text-[13px] font-semibold tabular-nums text-warning">
                      {formatMoney(client.total, currency)}
                    </TD>
                    <TD>
                      {isPaid ? (
                        <Badge
                          tone="success"
                          title="Fully paid"
                          className="gap-1 rounded-full px-2.5 py-0.5"
                        >
                          <Check className="size-3" />
                          Paid
                        </Badge>
                      ) : (
                        <Badge
                          tone="danger"
                          title={`${formatMoney(client.outstanding, currency)} outstanding`}
                          className="gap-1 rounded-full px-2.5 py-0.5"
                        >
                          <X className="size-3" />
                          Unpaid
                        </Badge>
                      )}
                    </TD>
                    <TD>
                      <Badge
                        tone={CLIENT_STATUS_TONE[client.status]}
                        className="gap-1.5 rounded-full px-2.5 py-0.5"
                      >
                        <span
                          className={cn(
                            "size-1.5 rounded-full",
                            STATUS_DOT_COLOR[client.status],
                          )}
                        />
                        {CLIENT_STATUS_LABEL[client.status]}
                      </Badge>
                    </TD>
                    <TD className="sticky right-0 bg-surface">
                      <div className="flex items-center justify-end gap-0.5">
                        <button
                          type="button"
                          onClick={() => setEditClient(client)}
                          aria-label={`Edit ${client.name}`}
                          title="Edit"
                          className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
                        >
                          <Pencil className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(client)}
                          aria-label={`Delete ${client.name}`}
                          title="Delete"
                          className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-danger-soft hover:text-danger"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>

          {/* Table Footer / Pagination */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 text-[12px] text-muted-foreground">
            <p>
              Showing {showingFrom}–{showingTo} of {sortedClients.length}{" "}
              client{sortedClients.length === 1 ? "" : "s"}
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <span>Rows per page</span>
                <Select
                  value={String(rowsPerPage)}
                  onChange={(event) => {
                    setRowsPerPage(Number(event.target.value));
                    setPage(1);
                  }}
                  aria-label="Rows per page"
                  className="h-8 w-16 rounded-lg px-2 text-[12px]"
                >
                  <option value="10">10</option>
                  <option value="25">25</option>
                  <option value="50">50</option>
                </Select>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={safePage <= 1}
                  aria-label="Previous page"
                  className="inline-flex size-7 items-center justify-center rounded-lg border border-border bg-surface text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground disabled:opacity-40"
                >
                  <ChevronLeft className="size-3.5" />
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                  (pageNum) => (
                    <button
                      key={pageNum}
                      type="button"
                      onClick={() => setPage(pageNum)}
                      className={cn(
                        "inline-flex size-7 items-center justify-center rounded-lg text-[12px] font-medium transition-colors",
                        pageNum === safePage
                          ? "bg-primary text-primary-foreground"
                          : "border border-border bg-surface text-muted-foreground hover:bg-surface-2 hover:text-foreground",
                      )}
                    >
                      {pageNum}
                    </button>
                  ),
                )}
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage >= totalPages}
                  aria-label="Next page"
                  className="inline-flex size-7 items-center justify-center rounded-lg border border-border bg-surface text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground disabled:opacity-40"
                >
                  <ChevronRight className="size-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between gap-2">
        <p className="text-[12px] text-muted-foreground">
          {sortedClients.length} client{sortedClients.length === 1 ? "" : "s"}
        </p>
        <Link
          href="/clients?new=1"
          className={buttonClass({ variant: "outline", size: "sm" })}
        >
          <Plus />
          Add client
        </Link>
      </div>

      {createOpen ? (
        <ClientFormDialog
          open={createOpen}
          onOpenChange={(open) => {
            if (open) setCreateOpen(true);
            else closeCreate();
          }}
          services={services}
          currency={currency}
        />
      ) : null}

      {editClient !== null ? (
        <ClientFormDialog
          open={editClient !== null}
          onOpenChange={(open) => {
            if (!open) setEditClient(null);
          }}
          client={editClient}
          services={services}
          currency={currency}
        />
      ) : null}

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={`Delete ${deleteTarget?.name ?? "client"}?`}
        description="This removes the client, their services, links, credentials, invoices and notes."
        confirmLabel="Delete client"
        onConfirm={() => deleteClient(deleteTarget!.id)}
      />
    </>
  );
}
