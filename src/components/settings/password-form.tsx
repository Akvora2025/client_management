"use client";

import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";

import { changePassword } from "@/actions/settings";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import type { ActionState } from "@/lib/action-state";

export function PasswordForm() {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    changePassword,
    undefined,
  );
  const formRef = useRef<HTMLFormElement>(null);
  const handled = useRef<ActionState>(undefined);

  useEffect(() => {
    if (!state || state === handled.current) return;
    handled.current = state;
    if (state.ok) {
      toast.success(state.message ?? "Password changed.");
      formRef.current?.reset();
    } else if (state.error) {
      toast.error(state.error);
    }
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className="space-y-4">
      {state?.error ? (
        <div className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2.5 text-[12px] text-danger">
          {state.error}
        </div>
      ) : null}

      <Field
        label="Current password"
        htmlFor="current"
        error={state?.fieldErrors?.current?.[0]}
      >
        <PasswordInput
          id="current"
          name="current"
          placeholder="Your current password"
          autoComplete="current-password"
          required
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="New password"
          htmlFor="next"
          error={state?.fieldErrors?.next?.[0]}
        >
          <PasswordInput
            id="next"
            name="next"
            placeholder="At least 8 characters"
            autoComplete="new-password"
            required
          />
        </Field>
        <Field
          label="Confirm new password"
          htmlFor="confirm"
          error={state?.fieldErrors?.confirm?.[0]}
        >
          <PasswordInput
            id="confirm"
            name="confirm"
            placeholder="Repeat the new password"
            autoComplete="new-password"
            required
          />
        </Field>
      </div>

      <div className="flex justify-end border-t border-border pt-4">
        <Button type="submit" variant="outline" disabled={pending}>
          {pending ? "Updating…" : "Change password"}
        </Button>
      </div>
    </form>
  );
}
