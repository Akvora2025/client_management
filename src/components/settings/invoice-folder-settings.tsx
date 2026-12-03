"use client";

import { useEffect, useState } from "react";
import { FolderOpen, RotateCcw } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  chooseInvoiceFolder,
  forgetInvoiceFolder,
  getSavedInvoiceFolder,
  supportsFolderDownload,
} from "@/lib/pdf-download";

export function InvoiceFolderSettings() {
  const [folder, setFolder] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [supported, setSupported] = useState(true);

  useEffect(() => {
    let active = true;
    getSavedInvoiceFolder()
      .then((name) => {
        if (!active) return;
        setFolder(name);
        setSupported(supportsFolderDownload());
      })
      .catch(() => {
        if (active) setFolder(null);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleChoose = async () => {
    setPending(true);
    try {
      const chosen = await chooseInvoiceFolder();
      if (chosen) {
        setFolder(chosen);
        toast.success(`Invoices will be saved to “${chosen}”.`);
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not select the folder.",
      );
    } finally {
      setPending(false);
    }
  };

  const handleForget = async () => {
    setPending(true);
    try {
      await forgetInvoiceFolder();
      setFolder(null);
      toast.success("Folder cleared. You will be asked again on the next download.");
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2.5 rounded-lg border border-border bg-surface-2/40 px-3 py-2.5">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface text-muted-foreground">
          <FolderOpen className="size-4" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-[12px] font-medium">
            {folder ? folder : "No folder selected"}
          </p>
          <p className="truncate text-[11px] text-muted-foreground">
            {supported
              ? "Invoice PDFs are saved as <Client Name>.pdf here."
              : "Your browser does not support folder selection. PDFs go to Downloads."}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleChoose}
          disabled={pending || !supported}
        >
          <FolderOpen />
          {folder ? "Change folder" : "Choose folder"}
        </Button>
        {folder ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleForget}
            disabled={pending}
          >
            <RotateCcw />
            Forget
          </Button>
        ) : null}
      </div>
    </div>
  );
}
