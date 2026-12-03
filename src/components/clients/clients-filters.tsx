"use client";

import { usePathname, useRouter } from "next/navigation";
import { Filter, LayoutGrid, Layers, Search, Wallet, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import type { ServiceOption } from "@/lib/client-types";
import {
  CLIENT_STATUSES,
  CLIENT_STATUS_LABEL,
} from "@/lib/constants";

export function ClientsFilters({
  q,
  status,
  payment,
  service,
  tag,
  tags,
  services,
}: {
  q: string;
  status: string;
  payment: string;
  service: string;
  tag: string;
  tags: string[];
  services: ServiceOption[];
}) {
  const router = useRouter();
  const pathname = usePathname();

  const buildUrl = (patch: Record<string, string>) => {
    const next = new URLSearchParams();
    const current: Record<string, string> = {
      q,
      status,
      payment,
      service,
      tag,
    };
    for (const [key, value] of Object.entries({ ...current, ...patch })) {
      if (value) next.set(key, value);
    }
    const query = next.toString();
    router.push(query ? `${pathname}?${query}` : pathname);
  };

  const hasFilters = Boolean(q || status || payment || service || tag);

  return (
    <>
      {tags.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-muted-foreground">
            Tags:
          </span>
          {tags.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => buildUrl({ tag: tag === item ? "" : item })}
              className={
                tag === item
                  ? "rounded-md border border-primary/30 bg-primary-soft px-2 py-0.5 text-[11px] font-medium text-primary"
                  : "rounded-md border border-border bg-surface px-2 py-0.5 text-[11px] text-muted-foreground transition-colors hover:text-foreground"
              }
            >
              {item}
            </button>
          ))}
        </div>
      ) : null}

      <div className="sticky top-14 z-20 -mx-1 bg-background/95 px-1 py-2 backdrop-blur">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const value = new FormData(event.currentTarget).get("q");
            buildUrl({ q: typeof value === "string" ? value : "" });
          }}
          className="flex flex-wrap items-center gap-2 lg:flex-nowrap"
        >
          <div className="relative min-w-44 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              name="q"
              defaultValue={q}
              placeholder="Search by name, email, phone or location..."
              className="h-10 rounded-xl pl-9"
            />
          </div>

          <div className="relative shrink-0">
            <Layers className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Select
              value={status}
              onChange={(event) => buildUrl({ status: event.target.value })}
              className="h-10 w-36 rounded-xl pl-8 xl:w-40"
              aria-label="Filter by status"
            >
              <option value="">All Statuses</option>
              {CLIENT_STATUSES.map((item) => (
                <option key={item} value={item}>
                  {CLIENT_STATUS_LABEL[item]}
                </option>
              ))}
            </Select>
          </div>

          <div className="relative shrink-0">
            <Wallet className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Select
              value={payment}
              onChange={(event) => buildUrl({ payment: event.target.value })}
              className="h-10 w-36 rounded-xl pl-8 xl:w-40"
              aria-label="Filter by payment"
            >
              <option value="">All Payments</option>
              <option value="paid">Paid</option>
              <option value="unpaid">Unpaid</option>
            </Select>
          </div>

          <div className="relative shrink-0">
            <LayoutGrid className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Select
              value={service}
              onChange={(event) => buildUrl({ service: event.target.value })}
              className="h-10 w-36 rounded-xl pl-8 xl:w-44"
              aria-label="Filter by service"
            >
              <option value="">All Services</option>
              {services.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </Select>
          </div>

          <Button
            type="button"
            variant={hasFilters ? "secondary" : "outline"}
            size="icon"
            onClick={() => {
              if (hasFilters) router.push(pathname);
            }}
            disabled={!hasFilters}
            title={hasFilters ? "Clear all filters" : "Filters"}
            aria-label={hasFilters ? "Clear all filters" : "Filters"}
            className="h-10 w-10 shrink-0 rounded-xl"
          >
            {hasFilters ? <X className="size-4" /> : <Filter className="size-4" />}
          </Button>
        </form>
      </div>
    </>
  );
}
