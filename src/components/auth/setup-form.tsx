"use client";

import { useActionState } from "react";
import { AlertCircle, ArrowRight } from "lucide-react";

import { createAdmin, type AuthState } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";

export function SetupForm() {
  const [state, formAction, pending] = useActionState<AuthState, FormData>(
    createAdmin,
    undefined,
  );

  return (
    <form action={formAction} className="space-y-4">
      {state?.error ? (
        <div className="flex items-start gap-2 rounded-lg border border-danger/30 bg-danger-soft px-3 py-2.5 text-[13px] text-danger">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{state.error}</span>
        </div>
      ) : null}

      <Field
        label="Your name"
        htmlFor="name"
        error={state?.fieldErrors?.name?.[0]}
      >
        <Input
          id="name"
          name="name"
          placeholder="Aravind"
          autoComplete="name"
          required
          autoFocus
        />
      </Field>

      <Field
        label="Email"
        htmlFor="email"
        error={state?.fieldErrors?.email?.[0]}
      >
        <Input
          id="email"
          name="email"
          type="email"
          placeholder="you@example.com"
          autoComplete="email"
          required
        />
      </Field>

      <Field
        label="Password"
        htmlFor="password"
        error={state?.fieldErrors?.password?.[0]}
        hint="At least 8 characters."
      >
        <PasswordInput
          id="password"
          name="password"
          autoComplete="new-password"
          placeholder="Choose a strong password"
          required
        />
      </Field>

      <Field
        label="Confirm password"
        htmlFor="confirm"
        error={state?.fieldErrors?.confirm?.[0]}
      >
        <PasswordInput
          id="confirm"
          name="confirm"
          autoComplete="new-password"
          placeholder="Repeat your password"
          required
        />
      </Field>

      <Button type="submit" className="w-full" size="lg" disabled={pending}>
        {pending ? "Creating account…" : "Create account"}
        {!pending ? <ArrowRight /> : null}
      </Button>
    </form>
  );
}
