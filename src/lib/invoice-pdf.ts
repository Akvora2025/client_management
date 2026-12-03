import "server-only";

import fontkit from "@pdf-lib/fontkit";
import {
  PDFDocument,
  PDFString,
  StandardFonts,
  degrees,
  rgb,
  type PDFFont,
  type PDFImage,
  type PDFPage,
  type RGB,
} from "pdf-lib";
import { readFile } from "node:fs/promises";
import path from "node:path";

import type { InvoiceItem, InvoiceKind, InvoiceStatus } from "@/lib/db/schema";
import {
  INVOICE_COLORS,
  getInvoiceStatusBadge,
  shouldShowCompletelyPaidWatermark,
} from "@/lib/invoice-design";
import type { AppSettings } from "@/lib/settings";

/* -------------------------------------------------------------------------- */
/*                                  Helpers                                   */
/* -------------------------------------------------------------------------- */

function hexRgb(hex: string): RGB {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return rgb(r, g, b);
}

const C = {
  ink: hexRgb(INVOICE_COLORS.ink),
  inkStrong: hexRgb(INVOICE_COLORS.inkStrong),
  inkMuted: hexRgb(INVOICE_COLORS.inkMuted),
  inkSubtle: hexRgb(INVOICE_COLORS.inkSubtle),
  border: hexRgb(INVOICE_COLORS.border),
  borderSubtle: hexRgb(INVOICE_COLORS.borderSubtle),
  tableHeaderBg: hexRgb(INVOICE_COLORS.tableHeaderBg),
  accentBlue: hexRgb(INVOICE_COLORS.accentBlue),
  accentBlueLight: hexRgb(INVOICE_COLORS.accentBlueLight),
  accentBlueSummaryBg: hexRgb(INVOICE_COLORS.accentBlueSummaryBg),
  waveDark: hexRgb(INVOICE_COLORS.accentBlueWaveDark),
  waveMid: hexRgb(INVOICE_COLORS.accentBlueWaveMid),
  waveLight: hexRgb(INVOICE_COLORS.accentBlueWaveLight),
  watermarkGreen: hexRgb(INVOICE_COLORS.watermarkGreen),
  danger: rgb(0.75, 0.15, 0.15),
  white: rgb(1, 1, 1),
};

function money(value: string | number, currency: string): string {
  const amount = Number(value);
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(Number.isFinite(amount) ? amount : 0);
  } catch {
    return `${currency} ${Number.isFinite(amount) ? amount.toFixed(2) : "0.00"}`;
  }
}

function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date =
    typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? new Date(`${value}T00:00:00`)
      : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function wrapText(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number,
  clean: (value: string) => string,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [""];
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(clean(test), size) > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

function websiteUrl(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

/** SVG path for a rounded rectangle in pdf-lib (origin at top-left: x, y+h). */
function roundedRectPath(w: number, h: number, r: number): string {
  const rad = Math.min(r, w / 2, h / 2);
  return [
    `M ${rad} 0`,
    `H ${w - rad}`,
    `A ${rad} ${rad} 0 0 1 ${w} ${rad}`,
    `V ${h - rad}`,
    `A ${rad} ${rad} 0 0 1 ${w - rad} ${h}`,
    `H ${rad}`,
    `A ${rad} ${rad} 0 0 1 0 ${h - rad}`,
    `V ${rad}`,
    `A ${rad} ${rad} 0 0 1 ${rad} 0`,
    "Z",
  ].join(" ");
}

/** SVG path for top-rounded rectangle (used for table header / summary top row). */
function topRoundedRectPath(w: number, h: number, r: number): string {
  const rad = Math.min(r, w / 2, h);
  return [
    `M ${rad} 0`,
    `H ${w - rad}`,
    `A ${rad} ${rad} 0 0 1 ${w} ${rad}`,
    `V ${h}`,
    `H 0`,
    `V ${rad}`,
    `A ${rad} ${rad} 0 0 1 ${rad} 0`,
    "Z",
  ].join(" ");
}

function drawRoundedBox(
  page: PDFPage,
  x: number,
  yBottom: number,
  w: number,
  h: number,
  r: number,
  options: {
    color?: RGB;
    borderColor?: RGB;
    borderWidth?: number;
    opacity?: number;
    borderOpacity?: number;
  },
) {
  page.drawSvgPath(roundedRectPath(w, h, r), {
    x,
    y: yBottom + h,
    color: options.color,
    borderColor: options.borderColor,
    borderWidth: options.borderWidth,
    opacity: options.opacity,
    borderOpacity: options.borderOpacity,
  });
}

/* -------------------------------------------------------------------------- */
/*                                Public Types                                */
/* -------------------------------------------------------------------------- */

export type InvoicePdfData = {
  kind?: InvoiceKind;
  reference: string | null;
  amount: string;
  advancePaid: string | number;
  pendingAmount?: string | number;
  currency: string;
  status: string;
  items: InvoiceItem[];
  dueDate: string | null;
  paidOn: string | null;
  method: string | null;
  notes: string | null;
  createdAt: Date | string;
  client: {
    name: string;
    email: string | null;
    phone: string | null;
    location: string | null;
  };
  settings: AppSettings;
  projectTotal: number;
};

/* -------------------------------------------------------------------------- */
/*                            Drawing Subroutines                             */
/* -------------------------------------------------------------------------- */

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 44;
const CONTENT_W = PAGE_W - MARGIN * 2;
const TOP_MARGIN = 40;
const FOOTER_ZONE_H = 68;
const MIN_CONTENT_Y = FOOTER_ZONE_H + 10;

type DrawContext = {
  pdf: PDFDocument;
  font: PDFFont;
  bold: PDFFont;
  logo: PDFImage | null;
  signature: PDFImage | null;
  clean: (value: string) => string;
  data: InvoicePdfData;
  isQuotation: boolean;
  companyName: string;
  companyEmail: string;
  companyWebsite: string;
};

function drawText(
  page: PDFPage,
  ctx: DrawContext,
  value: string,
  options: Parameters<PDFPage["drawText"]>[1],
) {
  page.drawText(ctx.clean(value), options);
}

/**
 * Draws the diagonal translucent "COMPLETELY PAID" pill watermark with a
 * circular checkmark icon across the central area of the first page.
 */
function drawCompletelyPaidWatermark(
  page: PDFPage,
  ctx: DrawContext,
  centerX: number,
  centerY: number,
) {
  const angleDeg = 27;
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const rotatePt = (dx: number, dy: number) => ({
    x: centerX + dx * cos - dy * sin,
    y: centerY + dx * sin + dy * cos,
  });

  const label = "COMPLETELY PAID";
  const fontSize = 23;
  const textW = ctx.bold.widthOfTextAtSize(ctx.clean(label), fontSize);
  const circleR = 13.5;
  const gap = 12;
  const padX = 20;
  const pillW = padX * 2 + circleR * 2 + gap + textW;
  const pillH = 48;
  const pillR = 12;

  // Build rotated rounded pill border via 24-point approximation around corners
  const hw = pillW / 2;
  const hh = pillH / 2;
  const pts: { x: number; y: number }[] = [];
  const corners = [
    { cx: hw - pillR, cy: hh - pillR, start: 0, end: Math.PI / 2 },
    { cx: -hw + pillR, cy: hh - pillR, start: Math.PI / 2, end: Math.PI },
    { cx: -hw + pillR, cy: -hh + pillR, start: Math.PI, end: (3 * Math.PI) / 2 },
    { cx: hw - pillR, cy: -hh + pillR, start: (3 * Math.PI) / 2, end: 2 * Math.PI },
  ];
  for (const c of corners) {
    for (let s = 0; s <= 5; s += 1) {
      const a = c.start + ((c.end - c.start) * s) / 5;
      pts.push(rotatePt(c.cx + Math.cos(a) * pillR, c.cy + Math.sin(a) * pillR));
    }
  }
  for (let i = 0; i < pts.length; i += 1) {
    const p1 = pts[i];
    const p2 = pts[(i + 1) % pts.length];
    page.drawLine({
      start: p1,
      end: p2,
      thickness: 2.2,
      color: C.watermarkGreen,
      opacity: 0.28,
    });
  }

  // Subtle translucent fill inside the watermark pill
  // Circle on left side of pill
  const circleLocalX = -hw + padX + circleR;
  const circleCenter = rotatePt(circleLocalX, 0);
  page.drawCircle({
    x: circleCenter.x,
    y: circleCenter.y,
    size: circleR,
    color: C.watermarkGreen,
    opacity: 0.24,
  });

  // White checkmark inside circle (rotated)
  const ck1 = rotatePt(circleLocalX - 5.2, -0.5);
  const ck2 = rotatePt(circleLocalX - 1.5, -4.2);
  const ck3 = rotatePt(circleLocalX + 5.8, 4.2);
  page.drawLine({
    start: ck1,
    end: ck2,
    thickness: 2.2,
    color: C.white,
    opacity: 0.9,
  });
  page.drawLine({
    start: ck2,
    end: ck3,
    thickness: 2.2,
    color: C.white,
    opacity: 0.9,
  });

  // "COMPLETELY PAID" text
  const textStartLocalX = circleLocalX + circleR + gap;
  const textPos = rotatePt(textStartLocalX, -fontSize * 0.34);
  drawText(page, ctx, label, {
    x: textPos.x,
    y: textPos.y,
    size: fontSize,
    font: ctx.bold,
    color: C.watermarkGreen,
    opacity: 0.28,
    rotate: degrees(angleDeg),
  });
}

function drawFooter(
  page: PDFPage,
  ctx: DrawContext,
  pageIndex: number,
  totalPages: number,
) {
  const dividerY = 54;
  page.drawLine({
    start: { x: MARGIN, y: dividerY },
    end: { x: PAGE_W - MARGIN, y: dividerY },
    thickness: 0.75,
    color: C.borderSubtle,
  });

  const footerText = ctx.isQuotation
    ? `This is your quotation for the services listed above. — ${ctx.companyName}.`
    : `Thank you for your business. — ${ctx.companyName}.`;

  drawText(page, ctx, footerText, {
    x: MARGIN,
    y: 36,
    size: 9,
    font: ctx.font,
    color: C.inkSubtle,
  });

  if (totalPages > 1) {
    const pageLabel = `Page ${pageIndex + 1} of ${totalPages}`;
    drawText(page, ctx, pageLabel, {
      x: PAGE_W - MARGIN - ctx.font.widthOfTextAtSize(pageLabel, 8.5) - 110,
      y: 36,
      size: 8.5,
      font: ctx.font,
      color: C.inkMuted,
    });
  }

  // Subtle blue wave decoration in bottom-right corner
  // Outer soft wave
  page.drawSvgPath(
    "M 0 60 C 45 55, 85 32, 130 22 C 165 14, 190 5, 210 0 L 210 60 Z",
    {
      x: PAGE_W - 210,
      y: 60,
      color: C.waveLight,
      opacity: 0.55,
    },
  );
  // Middle wave
  page.drawSvgPath(
    "M 0 46 C 42 42, 76 22, 118 14 C 145 9, 162 3, 175 0 L 175 46 Z",
    {
      x: PAGE_W - 175,
      y: 46,
      color: C.waveMid,
      opacity: 0.45,
    },
  );
  // Inner crisp wave
  page.drawSvgPath(
    "M 0 32 C 35 28, 65 14, 102 8 C 122 4, 135 1, 142 0 L 142 32 Z",
    {
      x: PAGE_W - 142,
      y: 32,
      color: C.waveDark,
      opacity: 0.72,
    },
  );
}

function drawPage1Header(page: PDFPage, ctx: DrawContext): number {
  const topY = PAGE_H - TOP_MARGIN;

  // Logo
  let brandX = MARGIN;
  if (ctx.logo) {
    const logoH = 38;
    const scale = logoH / ctx.logo.height;
    const logoW = ctx.logo.width * scale;
    page.drawImage(ctx.logo, {
      x: MARGIN,
      y: topY - logoH,
      width: logoW,
      height: logoH,
    });
    brandX = MARGIN + logoW + 12;
  }

  // Brand name
  drawText(page, ctx, `${ctx.companyName}.`, {
    x: brandX,
    y: topY - 18,
    size: 20,
    font: ctx.bold,
    color: C.inkStrong,
  });

  // Email · Website
  const contactY = topY - 35;
  drawText(page, ctx, ctx.companyEmail, {
    x: brandX,
    y: contactY,
    size: 8.5,
    font: ctx.font,
    color: C.inkSubtle,
  });
  const emailW = ctx.font.widthOfTextAtSize(ctx.clean(ctx.companyEmail), 8.5);
  const sep = "  ·  ";
  drawText(page, ctx, sep, {
    x: brandX + emailW,
    y: contactY,
    size: 8.5,
    font: ctx.font,
    color: C.inkMuted,
  });
  const sepW = ctx.font.widthOfTextAtSize(sep, 8.5);
  const webX = brandX + emailW + sepW;
  drawText(page, ctx, ctx.companyWebsite, {
    x: webX,
    y: contactY,
    size: 8.5,
    font: ctx.font,
    color: C.accentBlue,
  });
  const webW = ctx.font.widthOfTextAtSize(ctx.clean(ctx.companyWebsite), 8.5);
  page.drawLine({
    start: { x: webX, y: contactY - 1.5 },
    end: { x: webX + webW, y: contactY - 1.5 },
    thickness: 0.6,
    color: C.accentBlue,
  });
  const linkUrl = websiteUrl(ctx.companyWebsite);
  if (linkUrl) {
    const annot = ctx.pdf.context.obj({
      Type: "Annot",
      Subtype: "Link",
      Rect: [webX, contactY - 3, webX + webW, contactY + 10],
      Border: [0, 0, 0],
      A: { Type: "Action", S: "URI", URI: PDFString.of(linkUrl) },
    });
    page.node.addAnnot(ctx.pdf.context.register(annot));
  }

  // Subtle vertical divider before INVOICE heading
  const docTitle = ctx.isQuotation ? "QUOTATION" : "INVOICE";
  const titleW = ctx.bold.widthOfTextAtSize(docTitle, 22);
  const titleX = PAGE_W - MARGIN - titleW;
  const dividerX = titleX - 24;
  page.drawLine({
    start: { x: dividerX, y: topY - 4 },
    end: { x: dividerX, y: topY - 40 },
    thickness: 0.75,
    color: C.borderSubtle,
  });

  // INVOICE / QUOTATION heading + blue underline bar
  drawText(page, ctx, docTitle, {
    x: titleX,
    y: topY - 24,
    size: 22,
    font: ctx.bold,
    color: C.inkStrong,
  });
  drawRoundedBox(page, titleX, topY - 34, Math.min(44, titleW * 0.45), 3, 1.5, {
    color: C.accentBlue,
  });

  return topY - 56;
}

function drawContinuationHeader(page: PDFPage, ctx: DrawContext): number {
  const topY = PAGE_H - TOP_MARGIN;
  let brandX = MARGIN;
  if (ctx.logo) {
    const logoH = 24;
    const scale = logoH / ctx.logo.height;
    const logoW = ctx.logo.width * scale;
    page.drawImage(ctx.logo, {
      x: MARGIN,
      y: topY - logoH,
      width: logoW,
      height: logoH,
    });
    brandX = MARGIN + logoW + 8;
  }

  drawText(page, ctx, `${ctx.companyName}.`, {
    x: brandX,
    y: topY - 16,
    size: 13,
    font: ctx.bold,
    color: C.inkStrong,
  });

  const label = `${ctx.isQuotation ? "QUOTATION" : "INVOICE"} ${ctx.data.reference || ""} — Continued`.trim();
  const labelW = ctx.bold.widthOfTextAtSize(ctx.clean(label), 9.5);
  drawText(page, ctx, label, {
    x: PAGE_W - MARGIN - labelW,
    y: topY - 15,
    size: 9.5,
    font: ctx.bold,
    color: C.inkMuted,
  });

  page.drawLine({
    start: { x: MARGIN, y: topY - 32 },
    end: { x: PAGE_W - MARGIN, y: topY - 32 },
    thickness: 0.75,
    color: C.borderSubtle,
  });

  return topY - 48;
}

function drawMetadataPanel(page: PDFPage, ctx: DrawContext, topY: number): number {
  const boxH = 50;
  const yBottom = topY - boxH;
  drawRoundedBox(page, MARGIN, yBottom, CONTENT_W, boxH, 8, {
    color: C.white,
    borderColor: C.border,
    borderWidth: 0.9,
  });

  const cols = ctx.isQuotation
    ? [
        {
          label: "Quotation #",
          value: ctx.data.reference || "—",
          isStatus: false,
        },
        {
          label: "Date",
          value: formatDate(ctx.data.createdAt),
          isStatus: false,
        },
        {
          label: "Valid until",
          value: formatDate(ctx.data.dueDate),
          isStatus: false,
        },
        {
          label: "Status",
          value: ctx.data.status,
          isStatus: true,
        },
      ]
    : [
        {
          label: "Invoice #",
          value: ctx.data.reference || "—",
          isStatus: false,
        },
        {
          label: "Date",
          value: formatDate(ctx.data.createdAt),
          isStatus: false,
        },
        {
          label: "Status",
          value: ctx.data.status,
          isStatus: true,
        },
      ];
  const colW = CONTENT_W / cols.length;

  cols.forEach((col, i) => {
    const colX = MARGIN + i * colW;
    if (i > 0) {
      page.drawLine({
        start: { x: colX, y: yBottom + 10 },
        end: { x: colX, y: yBottom + boxH - 10 },
        thickness: 0.75,
        color: C.borderSubtle,
      });
    }

    const padL = colX + 14;
    drawText(page, ctx, col.label, {
      x: padL,
      y: yBottom + boxH - 17,
      size: 8.5,
      font: ctx.font,
      color: C.inkMuted,
    });

    if (col.isStatus) {
      const badge = getInvoiceStatusBadge(
        ctx.isQuotation ? "quotation" : "invoice",
        (ctx.data.status as InvoiceStatus) || "pending",
      );
      const badgeTextW = ctx.bold.widthOfTextAtSize(badge.label, 8.5);
      const pillW = badgeTextW + 18;
      const pillH = 18;
      const pillY = yBottom + 9;
      drawRoundedBox(page, padL, pillY, pillW, pillH, pillH / 2, {
        color: hexRgb(badge.bgHex),
      });
      drawText(page, ctx, badge.label, {
        x: padL + 9,
        y: pillY + 5.5,
        size: 8.5,
        font: ctx.bold,
        color: hexRgb(badge.textHex),
      });
    } else {
      drawText(page, ctx, col.value, {
        x: padL,
        y: yBottom + 13,
        size: 10,
        font: ctx.bold,
        color: C.inkStrong,
      });
    }
  });

  return yBottom - 16;
}

function drawBilledToSection(page: PDFPage, ctx: DrawContext, topY: number): number {
  const barX = MARGIN;
  const textX = MARGIN + 10;
  const maxLineW = CONTENT_W - 10;

  let curY = topY - 9;
  drawText(page, ctx, ctx.isQuotation ? "PREPARED FOR" : "BILLED TO", {
    x: textX,
    y: curY,
    size: 8,
    font: ctx.bold,
    color: C.inkMuted,
  });

  curY -= 15;
  drawText(page, ctx, ctx.data.client.name, {
    x: textX,
    y: curY,
    size: 11,
    font: ctx.bold,
    color: C.inkStrong,
  });

  const details = [
    ctx.data.client.email,
    ctx.data.client.phone,
    ctx.data.client.location,
  ].filter(Boolean) as string[];

  if (details.length > 0) {
    const nameW = ctx.bold.widthOfTextAtSize(ctx.clean(ctx.data.client.name), 11);
    const detailsInline = `  ·  ${details.join("  ·  ")}`;
    const detailsInlineW = ctx.font.widthOfTextAtSize(ctx.clean(detailsInline), 9);

    if (nameW + detailsInlineW <= maxLineW) {
      drawText(page, ctx, detailsInline, {
        x: textX + nameW,
        y: curY,
        size: 9,
        font: ctx.font,
        color: C.inkSubtle,
      });
    } else {
      curY -= 13;
      const wrapped = wrapText(details.join("  ·  "), ctx.font, 9, maxLineW, ctx.clean);
      for (let i = 0; i < wrapped.length; i += 1) {
        drawText(page, ctx, wrapped[i], {
          x: textX,
          y: curY,
          size: 9,
          font: ctx.font,
          color: C.inkSubtle,
        });
        if (i < wrapped.length - 1) curY -= 12;
      }
    }
  }

  // Blue vertical accent bar spanning BILLED TO + client line(s)
  const barBottom = curY - 3;
  const barHeight = topY - barBottom;
  page.drawRectangle({
    x: barX,
    y: barBottom,
    width: 2.2,
    height: barHeight,
    color: C.accentBlue,
  });

  return barBottom - 14;
}

const TABLE_HEADER_H = 28;
const ROW_LINE_H = 13.5;
const ROW_PAD_Y = 10;

function drawTableHeader(
  page: PDFPage,
  ctx: DrawContext,
  topY: number,
  continued: boolean,
): number {
  const yBottom = topY - TABLE_HEADER_H;
  page.drawRectangle({
    x: MARGIN,
    y: yBottom,
    width: CONTENT_W,
    height: TABLE_HEADER_H,
    color: C.tableHeaderBg,
  });
  page.drawLine({
    start: { x: MARGIN, y: topY },
    end: { x: MARGIN + CONTENT_W, y: topY },
    thickness: 0.9,
    color: C.border,
  });
  page.drawLine({
    start: { x: MARGIN, y: yBottom },
    end: { x: MARGIN + CONTENT_W, y: yBottom },
    thickness: 0.75,
    color: C.borderSubtle,
  });

  drawText(page, ctx, continued ? "SERVICE (CONTINUED)" : "SERVICE", {
    x: MARGIN + 16,
    y: yBottom + 10,
    size: 9,
    font: ctx.bold,
    color: C.inkStrong,
  });
  const priceHdr = "PRICE";
  const priceHdrW = ctx.bold.widthOfTextAtSize(priceHdr, 9);
  drawText(page, ctx, priceHdr, {
    x: MARGIN + CONTENT_W - 16 - priceHdrW,
    y: yBottom + 10,
    size: 9,
    font: ctx.bold,
    color: C.inkStrong,
  });

  return yBottom;
}

function measureServiceRowHeight(
  item: InvoiceItem,
  ctx: DrawContext,
  serviceColW: number,
): { lines: string[]; height: number } {
  const lines = wrapText(item.name, ctx.font, 10, serviceColW, ctx.clean);
  const height = Math.max(30, lines.length * ROW_LINE_H + ROW_PAD_Y * 2);
  return { lines, height };
}

function drawPaymentSummary(
  page: PDFPage,
  ctx: DrawContext,
  topY: number,
): number {
  const summaryW = 248;
  const summaryX = PAGE_W - MARGIN - summaryW;
  const total = Number(ctx.data.amount) || 0;

  type SummaryRow = {
    label: string;
    value: string;
    primary?: boolean;
    danger?: boolean;
  };

  const rows: SummaryRow[] = [];
  if (ctx.isQuotation) {
    rows.push({
      label: "Quotation total",
      value: money(total, ctx.data.currency),
      primary: true,
    });
  } else {
    const advance = Number(ctx.data.advancePaid) || 0;
    const pending = Number(ctx.data.pendingAmount) || 0;
    const remaining = Math.max(0, ctx.data.projectTotal - total - advance);
    rows.push({
      label: ctx.data.method ? `Paid via ${ctx.data.method}` : "Paid",
      value: money(total, ctx.data.currency),
      primary: true,
    });
    if (ctx.data.status === "partially_paid" || pending > 0) {
      rows.push({
        label: "Pending",
        value: money(pending, ctx.data.currency),
      });
    }
    rows.push(
      {
        label: "Advance paid",
        value: money(advance, ctx.data.currency),
      },
      {
        label: "Project total",
        value: money(ctx.data.projectTotal, ctx.data.currency),
      },
      {
        label: "Remaining unpaid",
        value: money(remaining, ctx.data.currency),
        danger: remaining > 0,
      },
    );
  }

  const primaryH = 34;
  const regularH = 27;
  const totalH =
    primaryH + Math.max(0, rows.length - 1) * regularH;
  const boxBottom = topY - totalH;

  // Background for primary top row
  if (rows.length === 1) {
    drawRoundedBox(page, summaryX, boxBottom, summaryW, totalH, 8, {
      color: C.accentBlueSummaryBg,
    });
  } else {
    page.drawSvgPath(topRoundedRectPath(summaryW, primaryH, 8), {
      x: summaryX,
      y: topY,
      color: C.accentBlueSummaryBg,
    });
  }

  let curY = topY;
  rows.forEach((row, idx) => {
    const rowH = row.primary ? primaryH : regularH;
    const rowBottom = curY - rowH;

    if (idx > 0) {
      page.drawLine({
        start: { x: summaryX, y: curY },
        end: { x: summaryX + summaryW, y: curY },
        thickness: 0.6,
        color: C.borderSubtle,
      });
    }

    const fontSize = row.primary ? 10.5 : 9.5;
    const fontUsed = row.primary ? ctx.bold : ctx.font;
    const labelColor = row.primary ? C.inkStrong : C.inkSubtle;
    const valColor = row.danger
      ? C.danger
      : row.primary
        ? C.inkStrong
        : C.ink;

    const textY = rowBottom + (rowH - fontSize) / 2 + 2;
    drawText(page, ctx, row.label, {
      x: summaryX + 14,
      y: textY,
      size: fontSize,
      font: fontUsed,
      color: labelColor,
    });

    const valW = (row.primary ? ctx.bold : ctx.font).widthOfTextAtSize(
      ctx.clean(row.value),
      fontSize,
    );
    drawText(page, ctx, row.value, {
      x: summaryX + summaryW - 14 - valW,
      y: textY,
      size: fontSize,
      font: row.primary ? ctx.bold : ctx.font,
      color: valColor,
    });

    curY = rowBottom;
  });

  // Outer rounded border over the summary box
  drawRoundedBox(page, summaryX, boxBottom, summaryW, totalH, 8, {
    borderColor: C.border,
    borderWidth: 0.9,
  });

  return boxBottom - 14;
}

const SIGNATURE_BLOCK_H = 56;

function drawSignatureBlock(
  page: PDFPage,
  ctx: DrawContext,
  bottomY: number,
) {
  const sigH = 30;
  const sigW = ctx.signature
    ? sigH * (ctx.signature.width / ctx.signature.height)
    : 90;

  const nameText = "Aravind. K";
  const nameSize = 10;
  const roleText = `CEO, ${ctx.companyName}`;
  const roleSize = 8.5;

  const nameW = ctx.bold.widthOfTextAtSize(ctx.clean(nameText), nameSize);
  const roleW = ctx.font.widthOfTextAtSize(ctx.clean(roleText), roleSize);
  const blockW = Math.max(sigW, nameW, roleW);
  const blockX = PAGE_W - MARGIN - blockW;

  const roleY = bottomY;
  const nameY = roleY + 12;
  const imgY = nameY + 14;

  if (ctx.signature) {
    // Compensate for the ~14.4% transparent left margin inside the PNG so the
    // signature's initial stroke aligns directly above "Aravind. K".
    const leftInsetOffset = sigW * (312 / 2172);
    page.drawImage(ctx.signature, {
      x: blockX - leftInsetOffset,
      y: imgY,
      width: sigW,
      height: sigH,
    });
  }

  drawText(page, ctx, nameText, {
    x: blockX,
    y: nameY,
    size: nameSize,
    font: ctx.bold,
    color: C.inkStrong,
  });

  drawText(page, ctx, roleText, {
    x: blockX,
    y: roleY,
    size: roleSize,
    font: ctx.font,
    color: C.inkSubtle,
  });
}

/* -------------------------------------------------------------------------- */
/*                             Main PDF Generator                             */
/* -------------------------------------------------------------------------- */

export async function generateInvoicePdf(data: InvoicePdfData): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();

  // Embed Unicode fonts so ₹ and non-Latin client names render accurately.
  let font: PDFFont;
  let bold: PDFFont;
  let unicode = true;
  try {
    pdf.registerFontkit(fontkit);
    const [regularBytes, boldBytes] = await Promise.all([
      readFile(path.join(process.cwd(), "public", "fonts", "NotoSans-Regular.ttf")),
      readFile(path.join(process.cwd(), "public", "fonts", "NotoSans-Bold.ttf")),
    ]);
    font = await pdf.embedFont(regularBytes, { subset: true });
    bold = await pdf.embedFont(boldBytes, { subset: true });
  } catch {
    unicode = false;
    font = await pdf.embedFont(StandardFonts.Helvetica);
    bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  }

  let logo: PDFImage | null = null;
  try {
    const logoBytes = await readFile(path.join(process.cwd(), "public", "logo.png"));
    logo = await pdf.embedPng(logoBytes);
  } catch {
    logo = null;
  }

  let signature: PDFImage | null = null;
  try {
    const sigBytes = await readFile(
      path.join(process.cwd(), "public", "signature", "aravind_signature_ceo.png"),
    );
    signature = await pdf.embedPng(sigBytes);
  } catch {
    signature = null;
  }

  const clean = (value: string): string =>
    unicode
      ? value
      : value.replace(/₹/g, "Rs.").replace(/[^\x00-\xFF]/g, "?");

  const isQuotation = (data.kind ?? "invoice") === "quotation";
  const ctx: DrawContext = {
    pdf,
    font,
    bold,
    logo,
    signature,
    clean,
    data,
    isQuotation,
    companyName: data.settings.companyName || "Akvora",
    companyEmail: data.settings.companyEmail || "contactakvora@gmail.com",
    companyWebsite: data.settings.companyWebsite || "akvora.in",
  };

  const items: InvoiceItem[] = data.items.length
    ? data.items
    : [
        {
          serviceId: null,
          name: isQuotation ? "Quotation amount" : "Invoice amount",
          price: data.amount,
        },
      ];

  const priceColReserve = 120;
  const serviceColW = CONTENT_W - 32 - priceColReserve;

  const pages: PDFPage[] = [];
  let page = pdf.addPage([PAGE_W, PAGE_H]);
  pages.push(page);

  let y = drawPage1Header(page, ctx);
  y = drawMetadataPanel(page, ctx, y);
  y = drawBilledToSection(page, ctx, y);

  // Start Services Table on Page 1
  let tableTopY = y;
  y = drawTableHeader(page, ctx, tableTopY, false);

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    const measured = measureServiceRowHeight(item, ctx, serviceColW);

    // If this row doesn't fit on the current page, close table with bottom line and paginate
    if (y - measured.height < MIN_CONTENT_Y) {
      page.drawLine({
        start: { x: MARGIN, y },
        end: { x: MARGIN + CONTENT_W, y },
        thickness: 0.9,
        color: C.border,
      });

      page = pdf.addPage([PAGE_W, PAGE_H]);
      pages.push(page);
      y = drawContinuationHeader(page, ctx);
      tableTopY = y;
      y = drawTableHeader(page, ctx, tableTopY, true);
    }

    const rowBottom = y - measured.height;
    // Draw horizontal divider above row (except first row right under header)
    if (y < tableTopY - TABLE_HEADER_H) {
      page.drawLine({
        start: { x: MARGIN, y },
        end: { x: MARGIN + CONTENT_W, y },
        thickness: 0.6,
        color: C.borderSubtle,
      });
    }

    // Draw service name lines
    measured.lines.forEach((line, lineIdx) => {
      drawText(page, ctx, line, {
        x: MARGIN + 16,
        y: y - ROW_PAD_Y - 9 - lineIdx * ROW_LINE_H,
        size: 10,
        font: ctx.font,
        color: C.ink,
      });
    });

    // Draw price right-aligned
    const priceStr = money(item.price, data.currency);
    const priceW = ctx.font.widthOfTextAtSize(ctx.clean(priceStr), 10);
    drawText(page, ctx, priceStr, {
      x: MARGIN + CONTENT_W - 16 - priceW,
      y: y - ROW_PAD_Y - 9,
      size: 10,
      font: ctx.font,
      color: C.ink,
    });

    y = rowBottom;
  }

  // Close final table segment with bottom horizontal line
  page.drawLine({
    start: { x: MARGIN, y },
    end: { x: MARGIN + CONTENT_W, y },
    thickness: 0.9,
    color: C.border,
  });

  y -= 16;

  // Measure Payment Summary height to ensure it never overlaps footer
  const hasPendingRow =
    !isQuotation &&
    (data.status === "partially_paid" || (Number(data.pendingAmount) || 0) > 0);
  const summaryRowsCount = isQuotation ? 1 : hasPendingRow ? 5 : 4;
  const summaryH = 34 + Math.max(0, summaryRowsCount - 1) * 27;
  const notesLines = data.notes
    ? wrapText(data.notes, ctx.font, 9, CONTENT_W, ctx.clean).slice(0, 6)
    : [];
  const notesH = notesLines.length > 0 ? 22 + notesLines.length * 12 : 0;

  if (y - summaryH < MIN_CONTENT_Y) {
    page = pdf.addPage([PAGE_W, PAGE_H]);
    pages.push(page);
    y = drawContinuationHeader(page, ctx);
  }

  y = drawPaymentSummary(page, ctx, y);

  if (notesLines.length > 0) {
    if (y - notesH < MIN_CONTENT_Y) {
      page = pdf.addPage([PAGE_W, PAGE_H]);
      pages.push(page);
      y = drawContinuationHeader(page, ctx);
    }
    drawText(page, ctx, "NOTES", {
      x: MARGIN,
      y: y - 4,
      size: 8.5,
      font: ctx.bold,
      color: C.inkMuted,
    });
    let ny = y - 18;
    for (const line of notesLines) {
      drawText(page, ctx, line, {
        x: MARGIN,
        y: ny,
        size: 9,
        font: ctx.font,
        color: C.inkSubtle,
      });
      ny -= 12;
    }
    y = ny;
  }

  // Ensure CEO signature fits cleanly at bottom-right of the last page
  const sigBottomY = MIN_CONTENT_Y + 6;
  const sigReserveTop = sigBottomY + SIGNATURE_BLOCK_H + 16;
  if (y < sigReserveTop) {
    page = pdf.addPage([PAGE_W, PAGE_H]);
    pages.push(page);
    y = drawContinuationHeader(page, ctx);
  }
  drawSignatureBlock(page, ctx, sigBottomY);

  // Draw COMPLETELY PAID watermark as an overlay on Page 1
  if (shouldShowCompletelyPaidWatermark(data.kind ?? "invoice", data.status)) {
    drawCompletelyPaidWatermark(pages[0], ctx, PAGE_W / 2, PAGE_H * 0.49);
  }

  // Draw consistent footer across every page
  pages.forEach((p, idx) => {
    drawFooter(p, ctx, idx, pages.length);
  });

  return pdf.save();
}
