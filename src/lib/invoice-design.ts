import type { InvoiceKind, InvoiceStatus } from "@/lib/db/schema";

/**
 * Shared visual design tokens for both the website invoice preview
 * (`InvoiceDocument`) and the generated PDF (`generateInvoicePdf`).
 * Keeping these in one place guarantees visual consistency.
 */
export const INVOICE_COLORS = {
  background: "#FFFFFF",
  ink: "#18181B",
  inkStrong: "#0F172A",
  inkMuted: "#64748B",
  inkSubtle: "#475569",
  border: "#D5DCE6",
  borderSubtle: "#E2E8F0",
  tableHeaderBg: "#F1F5F9",
  accentBlue: "#1D63ED",
  accentBlueLight: "#EBF3FE",
  accentBlueSummaryBg: "#E0ECFF",
  accentBlueWaveDark: "#1D63ED",
  accentBlueWaveMid: "#60A5FA",
  accentBlueWaveLight: "#BFDBFE",
  paidGreen: "#15803D",
  paidGreenBg: "#DCFCE7",
  watermarkGreen: "#16A34A",
  pendingAmber: "#B45309",
  pendingAmberBg: "#FEF3C7",
  overdueRed: "#B91C1C",
  overdueRedBg: "#FEE2E2",
  quotationBlue: "#1D4ED8",
  quotationBlueBg: "#DBEAFE",
} as const;

export function getInvoiceStatusBadge(
  kind: InvoiceKind,
  status: InvoiceStatus,
): { label: string; textHex: string; bgHex: string } {
  if (kind === "quotation") {
    return {
      label: "QUOTATION",
      textHex: INVOICE_COLORS.quotationBlue,
      bgHex: INVOICE_COLORS.quotationBlueBg,
    };
  }
  switch (status) {
    case "paid":
      return {
        label: "PAID",
        textHex: INVOICE_COLORS.paidGreen,
        bgHex: INVOICE_COLORS.paidGreenBg,
      };
    case "partially_paid":
      return {
        label: "PARTIALLY PAID",
        textHex: INVOICE_COLORS.pendingAmber,
        bgHex: INVOICE_COLORS.pendingAmberBg,
      };
    case "overdue":
      return {
        label: "OVERDUE",
        textHex: INVOICE_COLORS.overdueRed,
        bgHex: INVOICE_COLORS.overdueRedBg,
      };
    case "pending":
    default:
      return {
        label: "PENDING",
        textHex: INVOICE_COLORS.pendingAmber,
        bgHex: INVOICE_COLORS.pendingAmberBg,
      };
  }
}

export function shouldShowCompletelyPaidWatermark(
  kind: InvoiceKind,
  status: InvoiceStatus | string,
): boolean {
  return kind !== "quotation" && status === "paid";
}
