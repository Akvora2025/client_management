"use client";

import { Check } from "lucide-react";
import Image from "next/image";

import type { InvoiceKind, InvoiceStatus } from "@/lib/db/schema";
import {
  INVOICE_COLORS,
  getInvoiceStatusBadge,
  shouldShowCompletelyPaidWatermark,
} from "@/lib/invoice-design";
import { cn, formatDate, formatMoney } from "@/lib/utils";

export type InvoiceDocumentServiceRow = {
  id: string;
  name: string;
  price: string | number;
  selected?: boolean;
  onToggle?: () => void;
};

export function InvoiceDocument({
  kind = "invoice",
  reference,
  date,
  dueDate,
  status,
  companyName,
  companyEmail,
  companyWebsite,
  clientName,
  clientEmail,
  clientPhone,
  clientLocation,
  rows,
  currency,
  paidAmount,
  pendingAmount = 0,
  advancePaid,
  projectTotal,
  remainingUnpaid,
  method,
  notes,
  selectionBar,
}: {
  kind?: InvoiceKind;
  reference: string | null;
  date: Date | string;
  dueDate: string | null;
  status: InvoiceStatus;
  companyName: string;
  companyEmail?: string | null;
  companyWebsite?: string | null;
  clientName: string;
  clientEmail: string | null;
  clientPhone: string | null;
  clientLocation: string | null;
  rows: InvoiceDocumentServiceRow[];
  currency: string;
  paidAmount: number;
  pendingAmount?: number;
  advancePaid: number;
  projectTotal: number;
  remainingUnpaid: number;
  method?: string | null;
  notes?: string | null;
  selectionBar?: React.ReactNode;
}) {
  const isQuotation = kind === "quotation";
  const badge = getInvoiceStatusBadge(kind, status);
  const showWatermark = shouldShowCompletelyPaidWatermark(kind, status);
  const resolvedEmail = companyEmail || "contactakvora@gmail.com";
  const resolvedWebsite = companyWebsite || "akvora.in";
  const websiteHref = /^https?:\/\//i.test(resolvedWebsite)
    ? resolvedWebsite
    : `https://${resolvedWebsite}`;

  return (
    <div className="rounded-xl bg-zinc-100 p-3 sm:p-5">
      <div
        className="relative mx-auto max-w-2xl overflow-hidden rounded-sm bg-white p-6 text-[#18181B] shadow-[0_8px_30px_rgba(0,0,0,0.12)] sm:p-8"
        style={{ backgroundColor: INVOICE_COLORS.background }}
      >
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <Image
              src="/logo.png"
              alt={companyName}
              width={40}
              height={40}
              className="size-10 object-contain"
            />
            <div>
              <p className="text-[20px] font-bold leading-tight tracking-tight text-[#0F172A]">
                {companyName}.
              </p>
              <p className="mt-0.5 text-[11px] text-[#475569]">
                <span>{resolvedEmail}</span>
                <span className="mx-1.5 text-[#64748B]">·</span>
                <a
                  href={websiteHref}
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-2"
                  style={{ color: INVOICE_COLORS.accentBlue }}
                >
                  {resolvedWebsite}
                </a>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-5">
            <div className="hidden h-10 w-px bg-[#E2E8F0] sm:block" />
            <div>
              <p className="text-[24px] font-extrabold leading-none tracking-tight text-[#0F172A]">
                {isQuotation ? "QUOTATION" : "INVOICE"}
              </p>
              <div
                className="mt-2 h-[3px] w-11 rounded-full"
                style={{ backgroundColor: INVOICE_COLORS.accentBlue }}
              />
            </div>
          </div>
        </div>

        {/* Metadata rounded panel */}
        <div
          className={cn(
            "mt-4 grid grid-cols-2 divide-y divide-[#E2E8F0] rounded-[10px] border border-[#D5DCE6] bg-white sm:divide-x sm:divide-y-0",
            isQuotation ? "sm:grid-cols-4" : "sm:grid-cols-3",
          )}
        >
          <div className="px-3.5 py-2.5">
            <p className="text-[10px] text-[#64748B]">
              {isQuotation ? "Quotation #" : "Invoice #"}
            </p>
            <p className="mt-0.5 truncate text-[12px] font-bold text-[#0F172A]">
              {reference || "—"}
            </p>
          </div>
          <div className="px-3.5 py-2.5">
            <p className="text-[10px] text-[#64748B]">Date</p>
            <p className="mt-0.5 text-[12px] font-bold text-[#0F172A]">
              {formatDate(date)}
            </p>
          </div>
          {isQuotation ? (
            <div className="px-3.5 py-2.5">
              <p className="text-[10px] text-[#64748B]">Valid until</p>
              <p className="mt-0.5 text-[12px] font-bold text-[#0F172A]">
                {dueDate ? formatDate(dueDate) : "—"}
              </p>
            </div>
          ) : null}
          <div className="px-3.5 py-2.5">
            <p className="text-[10px] text-[#64748B]">Status</p>
            <span
              className="mt-1 inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wide"
              style={{
                backgroundColor: badge.bgHex,
                color: badge.textHex,
              }}
            >
              {badge.label}
            </span>
          </div>
        </div>

        {/* Billed To */}
        <div className="mt-4 flex items-stretch gap-2.5">
          <div
            className="w-[2.5px] shrink-0 rounded-full"
            style={{ backgroundColor: INVOICE_COLORS.accentBlue }}
          />
          <div className="min-w-0 space-y-1 text-[12px]">
            <p className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
              {isQuotation ? "Prepared for" : "Billed to"}
            </p>
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="text-[13px] font-bold text-[#0F172A]">
                {clientName}
              </span>
              {clientEmail ? (
                <span className="text-[#475569]">· {clientEmail}</span>
              ) : null}
              {clientPhone ? (
                <span className="text-[#475569]">· {clientPhone}</span>
              ) : null}
              {clientLocation ? (
                <span className="text-[#475569]">· {clientLocation}</span>
              ) : null}
            </div>
          </div>
        </div>

        {/* Central Content Wrapper (contains watermark overlay) */}
        <div className="relative mt-5">
          {/* COMPLETELY PAID Watermark Overlay */}
          {showWatermark ? (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center select-none"
            >
              <div
                className="-rotate-[27deg] flex items-center gap-3 rounded-xl border-[2.5px] px-5 py-2.5"
                style={{
                  borderColor: "rgba(22, 163, 74, 0.28)",
                  color: "rgba(22, 163, 74, 0.28)",
                }}
              >
                <span
                  className="flex size-7 shrink-0 items-center justify-center rounded-full text-white"
                  style={{ backgroundColor: "rgba(22, 163, 74, 0.28)" }}
                >
                  <Check className="size-4 stroke-[3]" />
                </span>
                <span className="whitespace-nowrap text-[22px] font-extrabold uppercase tracking-[0.08em] sm:text-[26px]">
                  COMPLETELY PAID
                </span>
              </div>
            </div>
          ) : null}

          {/* Services & Pricing Table */}
          <div className="border-y border-[#D5DCE6]">
            <div
              className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-2.5 text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#0F172A]"
              style={{ backgroundColor: INVOICE_COLORS.tableHeaderBg }}
            >
              <span>Service</span>
              <span>Price</span>
            </div>

            {rows.length === 0 ? (
              <p className="px-4 py-6 text-center text-[12px] text-[#64748B]">
                No services included yet.
              </p>
            ) : (
              <div className="divide-y divide-[#E2E8F0]">
                {rows.map((row) => {
                  const isSelected = row.selected ?? true;
                  const interactive = typeof row.onToggle === "function";
                  const content = (
                    <>
                      <span
                        className={cn(
                          "min-w-0 flex-1 break-words text-[13px]",
                          isSelected ? "text-[#18181B]" : "text-zinc-400",
                        )}
                      >
                        {row.name}
                      </span>
                      <span
                        className={cn(
                          "shrink-0 text-[13px] tabular-nums",
                          isSelected ? "text-[#18181B]" : "text-zinc-400",
                        )}
                      >
                        {formatMoney(row.price, currency)}
                      </span>
                    </>
                  );

                  if (interactive) {
                    return (
                      <button
                        key={row.id}
                        type="button"
                        onClick={row.onToggle}
                        className="flex w-full items-center justify-between gap-4 px-4 py-2.5 text-left transition-colors hover:bg-slate-50"
                      >
                        {content}
                      </button>
                    );
                  }

                  return (
                    <div
                      key={row.id}
                      className="flex items-center justify-between gap-4 px-4 py-2.5"
                    >
                      {content}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {selectionBar ? <div className="mt-2">{selectionBar}</div> : null}

          {/* Payment Summary (right-aligned) */}
          <div className="mt-4 flex justify-end">
            <div className="w-full overflow-hidden rounded-[10px] border border-[#D5DCE6] sm:w-72">
              {isQuotation ? (
                <div
                  className="flex items-center justify-between px-3.5 py-2.5 text-[13px] font-bold text-[#0F172A]"
                  style={{ backgroundColor: INVOICE_COLORS.accentBlueSummaryBg }}
                >
                  <span>Quotation total</span>
                  <span className="tabular-nums">
                    {formatMoney(paidAmount, currency)}
                  </span>
                </div>
              ) : (
                <div className="divide-y divide-[#E2E8F0]">
                  <div
                    className="flex items-center justify-between px-3.5 py-2.5 text-[13px] font-bold text-[#0F172A]"
                    style={{
                      backgroundColor: INVOICE_COLORS.accentBlueSummaryBg,
                    }}
                  >
                    <span>{method ? `Paid via ${method}` : "Paid"}</span>
                    <span className="tabular-nums">
                      {formatMoney(paidAmount, currency)}
                    </span>
                  </div>
                  {status === "partially_paid" || pendingAmount > 0 ? (
                    <div className="flex items-center justify-between px-3.5 py-2 text-[12px]">
                      <span className="text-[#475569]">Pending</span>
                      <span className="tabular-nums text-[#B45309] font-medium">
                        {formatMoney(pendingAmount, currency)}
                      </span>
                    </div>
                  ) : null}
                  <div className="flex items-center justify-between px-3.5 py-2 text-[12px]">
                    <span className="text-[#475569]">Advance paid</span>
                    <span className="tabular-nums text-[#18181B]">
                      {formatMoney(advancePaid, currency)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-3.5 py-2 text-[12px]">
                    <span className="text-[#475569]">Project total</span>
                    <span className="tabular-nums text-[#18181B]">
                      {formatMoney(projectTotal, currency)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-3.5 py-2 text-[12px]">
                    <span className="text-[#475569]">Remaining unpaid</span>
                    <span
                      className={cn(
                        "tabular-nums font-medium",
                        remainingUnpaid > 0
                          ? "text-[#B91C1C]"
                          : "text-[#18181B]",
                      )}
                    >
                      {formatMoney(remainingUnpaid, currency)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Notes (if any) */}
        {notes ? (
          <div className="mt-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
              Notes
            </p>
            <p className="mt-1 whitespace-pre-wrap text-[12px] text-[#475569]">
              {notes}
            </p>
          </div>
        ) : null}

        {/* CEO Signature */}
        <div className="mt-6 flex justify-end">
          <div className="text-left">
            <Image
              src="/signature/aravind_signature_ceo.png"
              alt="CEO Signature"
              width={108}
              height={36}
              className="-ml-3.5 h-9 w-auto object-contain"
            />
            <p className="mt-1 text-[12px] font-bold leading-tight text-[#0F172A]">
              Aravind. K
            </p>
            <p className="text-[10.5px] text-[#475569]">
              CEO, {companyName}
            </p>
          </div>
        </div>

        {/* Footer with subtle blue wave */}
        <div className="relative mt-8 border-t border-[#E2E8F0] pt-4 pb-2">
          <p className="relative z-10 text-[11px] text-[#475569]">
            {isQuotation
              ? `This is your quotation for the services listed above. — ${companyName}.`
              : `Thank you for your business. — ${companyName}.`}
          </p>

          {/* Bottom-right wave decoration */}
          <svg
            aria-hidden="true"
            viewBox="0 0 210 60"
            className="pointer-events-none absolute -bottom-6 -right-6 h-16 w-52 sm:-bottom-8 sm:-right-8"
            preserveAspectRatio="none"
          >
            <path
              d="M0 60 C45 55, 85 32, 130 22 C165 14, 190 5, 210 0 L210 60 Z"
              fill={INVOICE_COLORS.accentBlueWaveLight}
              fillOpacity="0.55"
            />
            <path
              d="M35 60 C77 56, 111 36, 153 28 C180 23, 197 17, 210 14 L210 60 Z"
              fill={INVOICE_COLORS.accentBlueWaveMid}
              fillOpacity="0.45"
            />
            <path
              d="M68 60 C103 56, 133 42, 170 36 C190 32, 203 29, 210 28 L210 60 Z"
              fill={INVOICE_COLORS.accentBlueWaveDark}
              fillOpacity="0.72"
            />
          </svg>
        </div>
      </div>
    </div>
  );
}
