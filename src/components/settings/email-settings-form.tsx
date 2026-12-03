"use client";

import { useActionState, useEffect, useRef } from "react";
import { Send } from "lucide-react";
import { toast } from "sonner";

import { sendTestEmail, updateEmailSettings } from "@/actions/settings";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, NumberInput } from "@/components/ui/input";
import type { ActionState } from "@/lib/action-state";

export function EmailSettingsForm({
  smtpHost,
  smtpPort,
  smtpUser,
  smtpFrom,
  hasPassword,
  defaultTestEmail,
}: {
  smtpHost: string | null;
  smtpPort: number | null;
  smtpUser: string | null;
  smtpFrom: string | null;
  hasPassword: boolean;
  defaultTestEmail: string;
}) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    updateEmailSettings,
    undefined,
  );
  const [testState, testAction, testPending] = useActionState<
    ActionState,
    FormData
  >(sendTestEmail, undefined);
  const handled = useRef<ActionState>(undefined);
  const handledTest = useRef<ActionState>(undefined);

  useEffect(() => {
    if (!state || state === handled.current) return;
    handled.current = state;
    if (state.ok) toast.success(state.message ?? "Saved.");
    else if (state.error) toast.error(state.error);
  }, [state]);

  useEffect(() => {
    if (!testState || testState === handledTest.current) return;
    handledTest.current = testState;
    if (testState.ok) toast.success(testState.message ?? "Test email sent.");
    else if (testState.error) toast.error(testState.error);
  }, [testState]);

  const configured = Boolean(smtpHost && smtpUser && hasPassword);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] text-muted-foreground">
          Used to email invoices with the PDF attached.
        </p>
        <Badge tone={configured ? "success" : "neutral"}>
          {configured ? "Configured" : "Not configured"}
        </Badge>
      </div>

      <form action={formAction} className="space-y-4">
        {state?.error ? (
          <div className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2.5 text-[12px] text-danger">
            {state.error}
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="SMTP host"
            htmlFor="smtpHost"
            error={state?.fieldErrors?.smtpHost?.[0]}
            hint="For Gmail: smtp.gmail.com"
          >
            <Input
              id="smtpHost"
              name="smtpHost"
              defaultValue={smtpHost ?? ""}
              placeholder="smtp.gmail.com"
            />
          </Field>
          <Field
            label="Port"
            htmlFor="smtpPort"
            error={state?.fieldErrors?.smtpPort?.[0]}
            hint="587 for TLS, 465 for SSL."
          >
            <NumberInput
              id="smtpPort"
              name="smtpPort"
              min="1"
              max="65535"
              defaultValue={smtpPort ?? 587}
              placeholder="587"
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="SMTP username"
            htmlFor="smtpUser"
            error={state?.fieldErrors?.smtpUser?.[0]}
            hint="Usually your full email address."
          >
            <Input
              id="smtpUser"
              name="smtpUser"
              defaultValue={smtpUser ?? ""}
              placeholder="you@gmail.com"
            />
          </Field>
          <Field
            label="SMTP password"
            htmlFor="smtpPassword"
            error={state?.fieldErrors?.smtpPassword?.[0]}
            hint={
              hasPassword
                ? "A password is saved. Leave blank to keep it."
                : "Gmail requires an App Password, not your normal password."
            }
          >
            <Input
              id="smtpPassword"
              name="smtpPassword"
              type="password"
              autoComplete="new-password"
              placeholder={hasPassword ? "•••••••• (saved)" : "App password"}
            />
          </Field>
        </div>

        <Field
          label="From address"
          htmlFor="smtpFrom"
          error={state?.fieldErrors?.smtpFrom?.[0]}
          hint="Shown as the sender. Defaults to the SMTP username."
        >
          <Input
            id="smtpFrom"
            name="smtpFrom"
            type="email"
            defaultValue={smtpFrom ?? ""}
            placeholder="contactakvora@gmail.com"
          />
        </Field>

        <div className="flex justify-end">
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : "Save email settings"}
          </Button>
        </div>
      </form>

      <form
        action={testAction}
        className="space-y-3 border-t border-border pt-4"
      >
        <Field
          label="Send a test email"
          htmlFor="test-to"
          error={testState?.fieldErrors?.to?.[0]}
          hint="Confirms the saved SMTP details work."
        >
          <div className="flex gap-2">
            <Input
              id="test-to"
              name="to"
              type="email"
              defaultValue={defaultTestEmail}
              placeholder="you@example.com"
            />
            <Button type="submit" variant="outline" disabled={testPending}>
              <Send />
              {testPending ? "Sending…" : "Send test"}
            </Button>
          </div>
        </Field>
      </form>
    </div>
  );
}
