# API Test Report — ClientDesk

## Scope

ClientDesk exposes **3 GET-only API routes** (`src/app/api/*`) and **10 Server Action modules** (`src/actions/*`).

## Live Unauthenticated Route & API Guard Results (`http://127.0.0.1:3099`)

| Route / Endpoint | Method | Expected | Actual Status | Redirect Location | Latency | Result |
| ---------------- | ------ | -------- | ------------- | ----------------- | ------- | ------ |
| `/` | GET | 307 → `/login` | `307` | `/login` | `124.67ms` | PASS |
| `/dashboard` | GET | 307 → `/login` | `307` | `/login?next=%2Fdashboard` | `5.87ms` | PASS |
| `/clients` | GET | 307 → `/login` | `307` | `/login?next=%2Fclients` | `4.46ms` | PASS |
| `/services` | GET | 307 → `/login` | `307` | `/login?next=%2Fservices` | `14.64ms` | PASS |
| `/settings` | GET | 307 → `/login` | `307` | `/login?next=%2Fsettings` | `15.88ms` | PASS |
| `/audit` | GET | 307 → `/login` | `307` | `/login?next=%2Faudit` | `3.57ms` | PASS |
| `/api/export/backup` | GET | 307 / 401 | `307` | `/login?next=%2Fapi%2Fexport%2Fbackup` | `11.96ms` | PASS |
| `/api/export/clients` | GET | 307 / 401 | `307` | `/login?next=%2Fapi%2Fexport%2Fclients` | `10.45ms` | PASS |
| `/api/invoices/[id]/pdf` | GET | 307 / 401 | `307` | `/login?next=%2Fapi%2Finvoices%2F...%2Fpdf` | `4.46ms` | PASS |

## Code-Level API & Server Action Findings

1. **HIGH — `updateSettings()` Zod Validation Failure** (`src/actions/settings.ts` lines 33–36):
   - `settingsSchema` requires `companyName`, but `updateSettings()` only passes `appName` and `currency` to `settingsSchema.safeParse(...)`. Submitting the Workspace Settings form always fails validation.
2. **LOW — `GET /api/export/clients` Paid Calculation Mismatch** (`src/app/api/export/clients/route.ts` lines 41–48):
   - Sums `invoice.status === "paid"` and `advancePaid` without filtering `invoice.kind === "invoice"`, unlike `getDashboardData()` and `collectedTotal()`.
3. **LOW — Missing Audit Logs on Export Endpoints**:
   - `GET /api/export/backup` and `GET /api/export/clients` do not call `logAudit({ action: "export", ... })`.
