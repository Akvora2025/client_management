import type { ReactNode } from "react";
import Image from "next/image";

import { ThemeToggle } from "@/components/theme-provider";

export function AuthShell({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="relative flex min-h-svh flex-col overflow-hidden bg-background">
      <div className="cm-dot-grid pointer-events-none absolute inset-0 opacity-50" />
      <div className="pointer-events-none absolute -top-40 left-1/2 h-80 w-[42rem] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />

      <div className="absolute right-4 top-4 z-10">
        <ThemeToggle />
      </div>

      <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-[26rem]">
          <div className="mb-6 flex flex-col items-center gap-3 text-center">
            <Image
              src="/logo.png"
              alt="Akvora"
              width={44}
              height={44}
              className="size-11 object-contain"
              priority
            />
            <div>
              <p className="text-[15px] font-semibold tracking-tight">Akvora</p>
              <p className="text-[12px] text-muted-foreground">
                Clients, platforms &amp; credentials in one place
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-6 shadow-xl shadow-black/[0.04] sm:p-7">
            <div className="mb-5 space-y-1">
              <h1 className="text-lg font-semibold tracking-tight">{title}</h1>
              <p className="text-[13px] leading-relaxed text-muted-foreground">
                {description}
              </p>
            </div>
            {children}
          </div>

          {footer ? (
            <div className="mt-4 text-center text-[12px] text-muted-foreground">
              {footer}
            </div>
          ) : null}
        </div>
      </main>
    </div>
  );
}
