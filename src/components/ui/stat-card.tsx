import type * as React from "react";

import { cn } from "@/lib/utils";

export type StatCardTone = "default" | "primary" | "success" | "warning" | "danger";

export type StatCardSecondary = {
  label: string;
  value: React.ReactNode;
  hint?: string;
  icon?: React.ReactNode;
  tone?: StatCardTone;
};

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "default",
  secondary,
  className,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  icon?: React.ReactNode;
  tone?: StatCardTone;
  secondary?: StatCardSecondary;
  className?: string;
}) {
  const tones = {
    default: "bg-surface-2 text-muted-foreground",
    primary: "bg-primary-soft text-primary",
    success: "bg-success-soft text-success",
    warning: "bg-warning-soft text-warning",
    danger: "bg-danger-soft text-danger",
  };
  const valueTones = {
    default: "text-foreground",
    primary: "text-primary",
    success: "text-success",
    warning: "text-warning",
    danger: "text-danger",
  };

  if (secondary) {
    const secondaryTone = secondary.tone ?? tone;
    const hasLeftIcon = Boolean(secondary.icon && icon);
    const rightIcon = secondary.icon ?? icon;
    const rightIconTone = secondary.icon ? secondaryTone : tone;

    return (
      <div
        className={cn(
          "rounded-xl border border-border bg-surface p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]",
          className,
        )}
      >
        <div className="grid grid-cols-2">
          <div className="min-w-0 border-r border-border pr-4">
            <div className="flex min-h-8 items-start justify-between gap-2">
              <p className="text-[12px] font-medium text-muted-foreground">
                {label}
              </p>
              {hasLeftIcon ? (
                <span
                  className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-lg [&_svg]:size-4",
                    tones[tone],
                  )}
                >
                  {icon}
                </span>
              ) : null}
            </div>
            <p
              className={cn(
                "mt-2 truncate text-xl font-semibold tracking-tight sm:text-2xl",
                valueTones[tone],
              )}
            >
              {value}
            </p>
            {hint ? (
              <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>
            ) : null}
          </div>

          <div className="min-w-0 pl-4">
            <div className="flex min-h-8 items-start justify-between gap-2">
              <p className="text-[12px] font-medium text-muted-foreground">
                {secondary.label}
              </p>
              {rightIcon ? (
                <span
                  className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-lg [&_svg]:size-4",
                    tones[rightIconTone],
                  )}
                >
                  {rightIcon}
                </span>
              ) : null}
            </div>
            <p
              className={cn(
                "mt-2 truncate text-xl font-semibold tracking-tight sm:text-2xl",
                valueTones[secondaryTone],
              )}
            >
              {secondary.value}
            </p>
            {secondary.hint ? (
              <p className="mt-1 text-[11px] text-muted-foreground">
                {secondary.hint}
              </p>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "rounded-xl border border-border bg-surface p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-[12px] font-medium text-muted-foreground">{label}</p>
        {icon ? (
          <span
            className={cn(
              "flex size-8 items-center justify-center rounded-lg [&_svg]:size-4",
              tones[tone],
            )}
          >
            {icon}
          </span>
        ) : null}
      </div>
      <p
        className={cn(
          "mt-2 text-2xl font-semibold tracking-tight",
          valueTones[tone],
        )}
      >
        {value}
      </p>
      {hint ? (
        <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}
