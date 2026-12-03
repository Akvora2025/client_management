"use client";

import {
  useActionState,
  useEffect,
  useRef,
} from "react";
import { toast } from "sonner";

import { updateSettings } from "@/actions/settings";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import type { ActionState } from "@/lib/action-state";
import { CURRENCIES } from "@/lib/constants";

export function SettingsForm({
  appName,
  companyName,
  companyEmail,
  companyWebsite,
  logoUrl,
  whatsappNumber,
  currency,
}: {
  appName: string;
  companyName: string;
  companyEmail: string | null;
  companyWebsite: string | null;
  logoUrl: string | null;
  whatsappNumber: string | null;
  currency: string;
}) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    updateSettings,
    undefined,
  );
  const handled = useRef<ActionState>(undefined);

  useEffect(() => {
    if (!state || state === handled.current) return;
    handled.current = state;
    if (state.ok) {
      toast.success(state.message ?? "Saved.");
    } else if (state.error) {
      toast.error(state.error);
    }
  }, [state]);

  return (
    <form action={formAction} className="space-y-4">
      {state?.error ? (
        <div className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2.5 text-[12px] text-danger">
          {state.error}
        </div>
      ) : null}

      <Field
        label="Workspace name"
        htmlFor="appName"
        error={state?.fieldErrors?.appName?.[0]}
        hint="Shown in the sidebar and page titles."
      >
        <Input
          id="appName"
          name="appName"
          defaultValue={appName}
          placeholder="Akvora"
          required
        />
      </Field>

      <Field
        label="Company name"
        htmlFor="companyName"
        error={state?.fieldErrors?.companyName?.[0]}
        hint="Shown on invoices (with a trailing dot)."
      >
        <Input
          id="companyName"
          name="companyName"
          defaultValue={companyName}
          placeholder="Akvora"
          required
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Company email"
          htmlFor="companyEmail"
          error={state?.fieldErrors?.companyEmail?.[0]}
        >
          <Input
            id="companyEmail"
            name="companyEmail"
            type="email"
            defaultValue={companyEmail ?? ""}
            placeholder="contactakvora@gmail.com"
          />
        </Field>
        <Field label="Company website" htmlFor="companyWebsite">
          <Input
            id="companyWebsite"
            name="companyWebsite"
            defaultValue={companyWebsite ?? ""}
            placeholder="akvora.in"
          />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="WhatsApp number"
          htmlFor="whatsappNumber"
          hint="Fallback recipient when a client has no phone."
        >
          <Input
            id="whatsappNumber"
            name="whatsappNumber"
            defaultValue={whatsappNumber ?? ""}
            placeholder="919876543210"
          />
        </Field>
        <Field
          label="Logo URL"
          htmlFor="logoUrl"
          hint="Path under /public, default /logo.png."
        >
          <Input
            id="logoUrl"
            name="logoUrl"
            defaultValue={logoUrl ?? ""}
            placeholder="/logo.png"
          />
        </Field>
      </div>

      <Field label="Currency" htmlFor="currency">
        <Select id="currency" name="currency" defaultValue={currency}>
          {CURRENCIES.map((item) => (
            <option key={item.code} value={item.code}>
              {item.label}
            </option>
          ))}
        </Select>
      </Field>

      <div className="flex justify-end border-t border-border pt-4">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save settings"}
        </Button>
      </div>
    </form>
  );
}
