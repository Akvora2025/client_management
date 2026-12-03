# Performance Improvement Report — ClientDesk

## Changes Implemented

1. **Eliminated `pdfBase64` Over-Fetching in Dashboard (`BUG-12`)**:
   - **Before** (`src/lib/queries.ts`): `getDashboardData()` ran `db.select().from(invoices)`, transferring every invoice's `pdf_base64` text column on every `/dashboard` load.
   - **After**: `getDashboardData()` selects only the 10 metadata/numeric columns (`id`, `clientId`, `kind`, `amount`, `advancePaid`, `status`, `dueDate`, `paidOn`, `reference`, `createdAt`), avoiding base64 PDF payloads over Neon HTTP.

## Measured Status

- Production build (`pnpm build`) and `pnpm test` verified after the change with 0 regressions.
- Live authenticated dashboard query timing was not measured against the user's production Neon database to avoid touching live data.
