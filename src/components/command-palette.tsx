"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import {
  Activity,
  ArrowUpRight,
  LayoutDashboard,
  Plus,
  Search,
  Settings,
  Users,
  Wrench,
} from "lucide-react";

type ClientOption = {
  id: string;
  name: string;
  email: string | null;
};

const pages = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/clients", label: "Clients", icon: Users },
  { href: "/services", label: "Services", icon: Wrench },
  { href: "/audit", label: "Activity", icon: Activity },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function CommandPalette({
  open,
  onOpenChange,
  clients,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clients: ClientOption[];
}) {
  const router = useRouter();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  const run = (href: string) => {
    onOpenChange(false);
    router.push(href);
  };

  return (
    <Command.Dialog
      open={open}
      onOpenChange={onOpenChange}
      label="Global search"
      overlayClassName="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] animate-fade-in"
      contentClassName="fixed left-1/2 top-[12vh] z-50 w-[calc(100vw-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl animate-zoom-in"
    >
      <div className="flex items-center gap-2 border-b border-border px-3.5">
        <Search className="size-4 shrink-0 text-muted-foreground" />
        <Command.Input
          placeholder="Search clients, pages or actions…"
          className="h-12 w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground/70"
        />
        <kbd className="rounded border border-border bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
          ESC
        </kbd>
      </div>

      <Command.List className="max-h-[22rem] overflow-y-auto p-2">
        <Command.Empty className="py-10 text-center text-[13px] text-muted-foreground">
          No results found.
        </Command.Empty>

        <Command.Group
          heading="Pages"
          className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.1em] [&_[cmdk-group-heading]]:text-muted-foreground"
        >
          {pages.map((page) => (
            <Command.Item
              key={page.href}
              value={`${page.label} ${page.href}`}
              onSelect={() => run(page.href)}
              className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] text-foreground data-[selected=true]:bg-surface-2"
            >
              <page.icon className="size-4 text-muted-foreground" />
              {page.label}
            </Command.Item>
          ))}
        </Command.Group>

        <Command.Group
          heading="Actions"
          className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.1em] [&_[cmdk-group-heading]]:text-muted-foreground"
        >
          <Command.Item
            value="Add client new"
            onSelect={() => run("/clients?new=1")}
            className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] text-foreground data-[selected=true]:bg-surface-2"
          >
            <Plus className="size-4 text-muted-foreground" />
            Add a new client
          </Command.Item>
          <Command.Item
            value="Add service new"
            onSelect={() => run("/services?new=1")}
            className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] text-foreground data-[selected=true]:bg-surface-2"
          >
            <Plus className="size-4 text-muted-foreground" />
            Add a new service
          </Command.Item>
        </Command.Group>

        {clients.length > 0 ? (
          <Command.Group
            heading="Clients"
            className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.1em] [&_[cmdk-group-heading]]:text-muted-foreground"
          >
            {clients.map((client) => (
              <Command.Item
                key={client.id}
                value={`${client.name} ${client.email ?? ""}`}
                keywords={[client.email ?? ""]}
                onSelect={() => run(`/clients/${client.id}`)}
                className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] text-foreground data-[selected=true]:bg-surface-2"
              >
                <Users className="size-4 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate">{client.name}</span>
                <span className="truncate text-[11px] text-muted-foreground">
                  {client.email}
                </span>
                <ArrowUpRight className="size-3.5 text-muted-foreground" />
              </Command.Item>
            ))}
          </Command.Group>
        ) : null}
      </Command.List>
    </Command.Dialog>
  );
}
