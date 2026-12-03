"use client";

import { useEffect, useState, useSyncExternalStore, useTransition, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ChevronsLeft,
  ChevronsRight,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings,
  Users,
  Wrench,
  X,
} from "lucide-react";

import { logout } from "@/actions/auth";
import { ThemeToggle } from "@/components/theme-provider";

const CommandPalette = dynamic(
  () => import("@/components/command-palette").then((m) => m.CommandPalette),
  { ssr: false },
);
import { Avatar } from "@/components/ui/avatar";
import { BackButton } from "@/components/ui/back-button";
import { Button, buttonClass } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/clients", label: "Clients", icon: Users },
  { href: "/services", label: "Services", icon: Wrench },
  { href: "/audit", label: "Activity", icon: Activity },
  { href: "/settings", label: "Settings", icon: Settings },
];

type User = {
  id: string;
  name: string;
  email: string;
};

type ClientOption = {
  id: string;
  name: string;
  email: string | null;
};

const SIDEBAR_STORAGE_KEY = "akvora.sidebar.collapsed";
const SIDEBAR_CHANGE_EVENT = "akvora-sidebar-change";

function subscribeToSidebar(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(SIDEBAR_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(SIDEBAR_CHANGE_EVENT, callback);
  };
}

function getSidebarSnapshot() {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function getSidebarServerSnapshot() {
  return false;
}

function NavLinks({
  collapsed = false,
  onNavigate,
}: {
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();

  return (
    <nav className="space-y-1">
      {navItems.map((item) => {
        const active =
          pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            title={collapsed ? item.label : undefined}
            aria-label={collapsed ? item.label : undefined}
            className={cn(
              "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors",
              collapsed && "justify-center px-0",
              active
                ? "bg-primary-soft text-primary"
                : "text-muted-foreground hover:bg-surface-2 hover:text-foreground",
            )}
          >
            <item.icon className="size-4 shrink-0" />
            {collapsed ? (
              <span className="sr-only">{item.label}</span>
            ) : (
              item.label
            )}
          </Link>
        );
      })}
    </nav>
  );
}

function SidebarContent({
  user,
  appName,
  collapsed = false,
  onNavigate,
  onSignOutClick,
}: {
  user: User;
  appName: string;
  collapsed?: boolean;
  onNavigate?: () => void;
  onSignOutClick: () => void;
}) {
  return (
    <div className="flex h-full flex-col">
      <div
        className={cn(
          "flex h-14 items-center",
          collapsed ? "justify-center px-2" : "gap-2.5 px-4",
        )}
      >
        <Image
          src="/logo.png"
          alt="Akvora"
          width={32}
          height={32}
          priority
          className="size-8 shrink-0 object-contain"
        />
        {collapsed ? null : (
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold tracking-tight">
              {appName}
            </p>
            <p className="truncate text-[10px] text-muted-foreground">
              Client workspace
            </p>
          </div>
        )}
      </div>

      <div className={cn("py-2", collapsed ? "px-2" : "px-3")}>
        <NavLinks collapsed={collapsed} onNavigate={onNavigate} />
      </div>

      <div className={cn("pt-2", collapsed ? "px-2" : "px-3")}>
        <Link
          href="/clients?new=1"
          onClick={onNavigate}
          title={collapsed ? "New client" : undefined}
          aria-label={collapsed ? "New client" : undefined}
          className={buttonClass({
            variant: "outline",
            size: "sm",
            className: cn(
              "w-full",
              collapsed ? "justify-center px-0" : "justify-start",
            ),
          })}
        >
          <Plus />
          {collapsed ? <span className="sr-only">New client</span> : "New client"}
        </Link>
      </div>

      <div className="mt-auto border-t border-border p-3">
        <div
          className={cn(
            "flex items-center gap-2.5 rounded-lg px-1 py-1.5",
            collapsed && "flex-col gap-1.5 px-0",
          )}
        >
          <Avatar name={user.name} size="sm" />
          {collapsed ? null : (
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12px] font-medium">{user.name}</p>
              <p className="truncate text-[11px] text-muted-foreground">
                {user.email}
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={onSignOutClick}
            title="Sign out"
            aria-label="Sign out"
            className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
          >
            <LogOut className="size-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

export function AppShell({
  user,
  appName,
  clients,
  children,
}: {
  user: User;
  appName: string;
  clients: ClientOption[];
  children: ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [signingOut, startSignOut] = useTransition();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((current) => !current);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
  const collapsed = useSyncExternalStore(
    subscribeToSidebar,
    getSidebarSnapshot,
    getSidebarServerSnapshot,
  );

  const toggleCollapsed = () => {
    try {
      window.localStorage.setItem(
        SIDEBAR_STORAGE_KEY,
        collapsed ? "0" : "1",
      );
    } catch {
      // Ignore write failures (private mode, quota, etc.).
    }
    window.dispatchEvent(new Event(SIDEBAR_CHANGE_EVENT));
  };

  return (
    <div className="flex min-h-svh">
      <aside
        className={cn(
          "sticky top-0 hidden h-svh shrink-0 border-r border-border bg-surface transition-[width] duration-200 ease-out lg:flex lg:flex-col",
          collapsed ? "w-16" : "w-60",
        )}
      >
        <SidebarContent
          user={user}
          appName={appName}
          collapsed={collapsed}
          onSignOutClick={() => setSignOutOpen(true)}
        />
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 animate-fade-in bg-black/45 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 w-64 animate-fade-in border-r border-border bg-surface shadow-xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu"
              className="absolute right-2 top-3 inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-surface-2"
            >
              <X className="size-4" />
            </button>
            <SidebarContent
              user={user}
              appName={appName}
              onNavigate={() => setMobileOpen(false)}
              onSignOutClick={() => {
                setMobileOpen(false);
                setSignOutOpen(true);
              }}
            />
          </div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border bg-background/85 px-4 backdrop-blur sm:px-6">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-surface-2 hover:text-foreground lg:hidden"
          >
            <Menu className="size-4" />
          </button>

          <BackButton />

          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground lg:inline-flex"
          >
            {collapsed ? (
              <ChevronsRight className="size-4" />
            ) : (
              <ChevronsLeft className="size-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="flex h-8 items-center gap-2 rounded-lg border border-border bg-surface-2/50 px-2.5 text-[12px] text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
          >
            <Search className="size-3.5" />
            <span className="hidden sm:inline">Search clients…</span>
            <kbd className="ml-2 hidden rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] sm:inline">
              ⌘K
            </kbd>
          </button>

          <div className="ml-auto flex items-center gap-1">
            <ThemeToggle />
            <div className="mx-1 hidden h-5 w-px bg-border sm:block" />
            <div className="hidden items-center gap-2 sm:flex">
              <Avatar name={user.name} size="sm" />
              <div className="leading-tight">
                <p className="max-w-32 truncate text-[12px] font-medium">
                  {user.name}
                </p>
                <p className="max-w-32 truncate text-[10px] text-muted-foreground">
                  {user.email}
                </p>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-7xl">{children}</div>
        </main>
      </div>

      {paletteOpen ? (
        <CommandPalette
          open={paletteOpen}
          onOpenChange={setPaletteOpen}
          clients={clients}
        />
      ) : null}

      {signOutOpen ? (
        <Modal
          open={signOutOpen}
          onClose={() => {
            if (!signingOut) setSignOutOpen(false);
          }}
          title="Sign out?"
          description="You will be signed out of your ClientDesk workspace."
          size="sm"
          footer={
            <>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setSignOutOpen(false)}
                disabled={signingOut}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={signingOut}
                onClick={() => {
                  startSignOut(async () => {
                    await logout();
                  });
                }}
              >
                <LogOut className="size-3.5" />
                {signingOut ? "Signing out…" : "Confirm Sign Out"}
              </Button>
            </>
          }
        >
          <p className="text-[13px] leading-relaxed text-muted-foreground">
            Signed in as <span className="font-medium text-foreground">{user.email}</span>.
          </p>
        </Modal>
      ) : null}
    </div>
  );
}
