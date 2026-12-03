type WritableFile = {
  write(data: Blob): Promise<void>;
  close(): Promise<void>;
};

type DirectoryHandle = {
  name: string;
  queryPermission(options: { mode: "readwrite" }): Promise<PermissionState>;
  requestPermission(options: { mode: "readwrite" }): Promise<PermissionState>;
  getFileHandle(
    name: string,
    options?: { create?: boolean },
  ): Promise<{ createWritable(): Promise<WritableFile> }>;
};

type PickerWindow = Window & {
  showDirectoryPicker?: (options?: {
    mode?: "read" | "readwrite";
    id?: string;
    startIn?: string;
  }) => Promise<DirectoryHandle>;
};

const DB_NAME = "akvora-files";
const STORE = "handles";
const KEY = "invoice-directory";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function readHandle(): Promise<DirectoryHandle | null> {
  try {
    const db = await openDatabase();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE, "readonly");
      const request = tx.objectStore(STORE).get(KEY);
      request.onsuccess = () => resolve((request.result as DirectoryHandle) ?? null);
      request.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function writeHandle(handle: DirectoryHandle | null): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      if (handle) tx.objectStore(STORE).put(handle, KEY);
      else tx.objectStore(STORE).delete(KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Folder memory is a convenience; ignore storage failures.
  }
}

function sanitizeFilename(name: string): string {
  const cleaned = name
    .replace(/[\\/:*?"<>|]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned || "Invoice";
}

function pickerAvailable(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof (window as PickerWindow).showDirectoryPicker === "function"
  );
}

export function supportsFolderDownload(): boolean {
  return pickerAvailable();
}

export async function getSavedInvoiceFolder(): Promise<string | null> {
  const handle = await readHandle();
  if (!handle) return null;
  try {
    const permission = await handle.queryPermission({ mode: "readwrite" });
    return permission === "granted" ? handle.name : null;
  } catch {
    return null;
  }
}

export async function forgetInvoiceFolder(): Promise<void> {
  await writeHandle(null);
}

/**
 * Ask the user to pick the folder invoices should be saved to.
 * Returns the folder name, or null if the picker was cancelled.
 */
export async function chooseInvoiceFolder(): Promise<string | null> {
  if (!pickerAvailable()) return null;
  try {
    const handle = await (window as PickerWindow).showDirectoryPicker!({
      mode: "readwrite",
      id: "akvora-invoices",
      startIn: "documents",
    });
    await writeHandle(handle);
    return handle.name;
  } catch (error) {
    if ((error as DOMException)?.name === "AbortError") return null;
    throw error;
  }
}

export type DownloadResult = {
  savedTo: "folder" | "downloads";
  folder?: string;
};

/**
 * Download the invoice PDF as "<Client Name>.pdf".
 * In Chromium browsers the user is asked once for the "Akvora clients
 * invoice" folder and the handle is remembered in IndexedDB.
 */
export async function downloadInvoicePdf(
  invoiceId: string,
  clientName: string,
  options?: { chooseFolder?: boolean },
): Promise<DownloadResult> {
  const filename = `${sanitizeFilename(clientName)}.pdf`;

  let handle: DirectoryHandle | null = null;
  if (pickerAvailable()) {
    if (!options?.chooseFolder) {
      handle = await readHandle();
      if (handle) {
        try {
          const permission = await handle.queryPermission({ mode: "readwrite" });
          if (permission !== "granted") {
            const requested = await handle.requestPermission({ mode: "readwrite" });
            if (requested !== "granted") handle = null;
          }
        } catch {
          handle = null;
        }
      }
    }

    if (!handle) {
      try {
        handle = await (window as PickerWindow).showDirectoryPicker!({
          mode: "readwrite",
          id: "akvora-invoices",
          startIn: "documents",
        });
        await writeHandle(handle);
      } catch (error) {
        if ((error as DOMException)?.name !== "AbortError") throw error;
        handle = null;
      }
    }
  }

  const response = await fetch(`/api/invoices/${invoiceId}/pdf?download=1`, {
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error("Could not generate the PDF. Try again in a moment.");
  }
  const blob = await response.blob();

  if (handle) {
    const fileHandle = await handle.getFileHandle(filename, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(blob);
    await writable.close();
    return { savedTo: "folder", folder: handle.name };
  }

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  return { savedTo: "downloads" };
}
