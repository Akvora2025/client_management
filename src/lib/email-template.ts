export type EmailTemplateOptions = {
  companyName: string;
  companyWebsite?: string | null;
  accentColor?: string;
};

export type EmailServiceItem = {
  name: string;
  price: string | number;
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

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

function renderBlock(block: string): string {
  const lines = block
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  return `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#3f3f46;">${lines
    .map(escapeHtml)
    .join("<br />")}</p>`;
}

/** Remove any plain-text services list / total so the table isn't duplicated. */
function stripServicesAndTotal(body: string): string {
  const lines = body.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];

  for (let index = 0; index < lines.length; index += 1) {
    const trimmed = lines[index].trim();

    if (/^services:\s*$/i.test(trimmed)) {
      let cursor = index + 1;
      while (
        cursor < lines.length &&
        (lines[cursor].trim() === "" || /^[-•]\s+/.test(lines[cursor].trim()))
      ) {
        cursor += 1;
      }
      index = cursor - 1;
      continue;
    }

    if (/^[-•]\s+/.test(trimmed)) continue;
    if (/^(invoice total|invoice amount|quotation total)\s*:/i.test(trimmed)) {
      continue;
    }

    out.push(lines[index]);
  }

  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

const WEBSITE = (website: string | null | undefined) => {
  const trimmed = (website || "").trim();
  return trimmed || null;
};

function websiteHref(website: string): string {
  return /^https?:\/\//i.test(website) ? website : `https://${website}`;
}

function footerHtml(
  companyName: string,
  companyWebsite: string | null | undefined,
  accentColor: string,
): string {
  const website = WEBSITE(companyWebsite);
  const link = website
    ? ` · <a href="${escapeHtml(websiteHref(website))}" style="color:${accentColor};text-decoration:none;">${escapeHtml(website)}</a>`
    : "";
  return `<p style="margin:0;font-size:12px;color:#6b7280;">${escapeHtml(companyName)}${link}</p>`;
}

/** A clear table of services with a colored heading and highlighted total row. */
export function renderServicesTable(
  items: EmailServiceItem[],
  currency: string,
  total: string | number,
  accentColor = "#4f46e5",
): string {
  const rows = items
    .map(
      (item) =>
        `<tr>
          <td style="padding:9px 10px;border-bottom:1px solid #eeeeef;font-size:14px;color:#3f3f46;">${escapeHtml(item.name)}</td>
          <td style="padding:9px 10px;border-bottom:1px solid #eeeeef;font-size:14px;text-align:right;color:#18181b;white-space:nowrap;">${escapeHtml(money(item.price, currency))}</td>
        </tr>`,
    )
    .join("");

  return `<table role="presentation" style="width:100%;border-collapse:collapse;margin:16px 0;">
    <thead>
      <tr>
        <th style="text-align:left;background:${accentColor};color:#ffffff;padding:9px 10px;font-size:13px;">Service</th>
        <th style="text-align:right;background:${accentColor};color:#ffffff;padding:9px 10px;font-size:13px;">Price</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
    <tfoot>
      <tr>
        <td style="padding:9px 10px;border-top:2px solid ${accentColor};font-weight:700;color:#18181b;">Total</td>
        <td style="padding:9px 10px;border-top:2px solid ${accentColor};font-weight:700;text-align:right;color:${accentColor};white-space:nowrap;">${escapeHtml(money(total, currency))}</td>
      </tr>
    </tfoot>
  </table>`;
}

/**
 * Turns the plain-text message shown in the send dialog into a branded HTML
 * email. The first paragraph becomes the heading. Full width on all screens.
 */
export function renderEmailBodyHtml(
  body: string,
  {
    companyName,
    companyWebsite,
    accentColor = "#4f46e5",
  }: EmailTemplateOptions,
): string {
  const normalized = body.replace(/\r\n/g, "\n").trim();
  const blocks = normalized ? normalized.split(/\n{2,}/) : [];

  const title = blocks.length
    ? escapeHtml(blocks[0]).replace(/\n/g, "<br />")
    : `A message from ${escapeHtml(companyName)}`;
  const content = blocks.slice(1).map(renderBlock).join("");

  return shell(
    `<h2 style="margin:0 0 18px;font-size:20px;line-height:1.35;color:${accentColor};">${title}</h2>${content}`,
    footerHtml(companyName, companyWebsite, accentColor),
  );
}

/** Invoice/quotation email: message + structured services table + footer. */
export function renderInvoiceEmailHtml({
  message,
  items,
  currency,
  total,
  accentColor = "#4f46e5",
  companyName,
  companyWebsite,
}: {
  message: string;
  items: EmailServiceItem[];
  currency: string;
  total: string | number;
  accentColor?: string;
  companyName: string;
  companyWebsite?: string | null;
}): string {
  const stripped = stripServicesAndTotal(message).replace(/\r\n/g, "\n").trim();
  const blocks = stripped ? stripped.split(/\n{2,}/) : [];

  const title = blocks.length
    ? escapeHtml(blocks[0]).replace(/\n/g, "<br />")
    : `A message from ${escapeHtml(companyName)}`;
  const content = blocks.slice(1).map(renderBlock).join("");

  const table =
    items.length > 0
      ? renderServicesTable(items, currency, total, accentColor)
      : "";

  return shell(
    `<h2 style="margin:0 0 18px;font-size:20px;line-height:1.35;color:${accentColor};">${title}</h2>${content}${table}`,
    footerHtml(companyName, companyWebsite, accentColor),
  );
}

function shell(content: string, footer: string): string {
  return `<!doctype html>
<html>
  <head><meta name="viewport" content="width=device-width, initial-scale=1" /></head>
  <body style="margin:0;padding:16px;background:#f6f6f7;font-family:Arial,Helvetica,sans-serif;">
    <div style="width:100%;max-width:100%;box-sizing:border-box;margin:0 auto;background:#ffffff;border:1px solid #e6e6ea;border-radius:12px;padding:20px;">
      ${content}
      <hr style="border:none;border-top:1px solid #e6e6ea;margin:22px 0 14px;" />
      ${footer}
    </div>
  </body>
</html>`;
}
