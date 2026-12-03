import type * as React from "react";

import { cn } from "@/lib/utils";

export type BadgeTone =
  | "default"
  | "primary"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "neutral";

const tones: Record<BadgeTone, string> = {
  default: "bg-surface-2 text-muted-foreground border-border",
  primary: "bg-primary-soft text-primary border-transparent",
  success: "bg-success-soft text-success border-transparent",
  warning: "bg-warning-soft text-warning border-transparent",
  danger: "bg-danger-soft text-danger border-transparent",
  info: "bg-info-soft text-info border-transparent",
  neutral: "bg-surface-2 text-muted-foreground border-border",
};

export function Badge({
  tone = "default",
  className,
  ...props
}: React.ComponentProps<"span"> & { tone?: BadgeTone | string }) {
  const toneClass = tones[(tone as BadgeTone) in tones ? (tone as BadgeTone) : "default"];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium leading-4",
        toneClass,
        className,
      )}
      {...props}
    />
  );
}
