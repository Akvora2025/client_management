"use client";

import Link from "next/link";
import { useActionState } from "react";
import { AlertCircle, ArrowRight } from "lucide-react";

import { login, type AuthState } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";

export function LoginForm({
  showSetupLink = false,
}: {
  showSetupLink?: boolean;
}) {
  const [state, formAction, pending] = useActionState<AuthState, FormData>(
    login,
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
        label="Email"
        htmlFor="email"
        error={state?.fieldErrors?.email?.[0]}
      >
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          required
          autoFocus
        />
      </Field>

      <Field
        label="Password"
        htmlFor="password"
        error={state?.fieldErrors?.password?.[0]}
      >
        <PasswordInput
          id="password"
          name="password"
          autoComplete="current-password"
          placeholder="Your password"
          required
        />
      </Field>

      <Button type="submit" className="w-full" size="lg" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
        {!pending ? <ArrowRight /> : null}
      </Button>

      {showSetupLink ? (
        <p className="text-center text-[12px] text-muted-foreground">
          First time here?{" "}
          <Link href="/setup" className="font-medium text-primary hover:underline">
            Create the admin account
          </Link>
        </p>
      ) : null}
    </form>
  );
}
