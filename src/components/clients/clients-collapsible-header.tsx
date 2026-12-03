"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight, ChevronUp } from "lucide-react";

const STORAGE_KEY = "akvora.clients.header.collapsed";
const CHANGE_EVENT = "akvora-clients-header-change";

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(CHANGE_EVENT, callback);
  };
}

function getSnapshot() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function getServerSnapshot() {
  return false;
}

export function ClientsCollapsibleHeader({
  children,
}: {
  children: ReactNode;
}) {
  const collapsed = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );

  const toggle = () => {
    try {
      window.localStorage.setItem(STORAGE_KEY, collapsed ? "0" : "1");
    } catch {
      // Ignore storage failures in private mode or restricted environments.
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-1.5 text-[12px] text-muted-foreground"
        >
          <Link href="/dashboard" className="hover:text-foreground">
            Home
          </Link>
          <ChevronRight className="size-3" />
          <span className="font-medium text-foreground">Clients</span>
        </nav>

        <button
          type="button"
          onClick={toggle}
          aria-expanded={!collapsed}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
        >
          {collapsed ? (
            <>
              <ChevronDown className="size-3.5" />
              <span>Show summary</span>
            </>
          ) : (
            <>
              <ChevronUp className="size-3.5" />
              <span>Hide summary</span>
            </>
          )}
        </button>
      </div>

      {collapsed ? null : <div className="space-y-4">{children}</div>}
    </div>
  );
}
