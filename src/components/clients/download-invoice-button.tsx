"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { toast } from "sonner";

import {
  buttonClass,
  type ButtonSize,
  type ButtonVariant,
} from "@/components/ui/button";
import { downloadInvoicePdf } from "@/lib/pdf-download";

export function DownloadInvoiceButton({
  invoiceId,
  clientName,
  variant = "outline",
  size = "sm",
  label = "Download PDF",
  iconOnly = false,
  className,
}: {
  invoiceId: string;
  clientName: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  label?: string;
  iconOnly?: boolean;
  className?: string;
}) {
  const [pending, setPending] = useState(false);

  const handleDownload = async () => {
    setPending(true);
    try {
      const result = await downloadInvoicePdf(invoiceId, clientName);
      toast.success(
        result.savedTo === "folder"
          ? `Saved to “${result.folder}” as ${clientName}.pdf`
          : `Downloaded ${clientName}.pdf`,
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not download the PDF. Try again.",
      );
    } finally {
      setPending(false);
    }
  };

  if (iconOnly) {
    return (
      <button
        type="button"
        onClick={handleDownload}
        disabled={pending}
        aria-label="Download PDF"
        title="Download PDF"
        className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground disabled:opacity-50"
      >
        <Download className="size-3.5" />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleDownload}
      disabled={pending}
      className={buttonClass({ variant, size, className })}
    >
      <Download />
      {pending ? "Saving…" : label}
    </button>
  );
}
