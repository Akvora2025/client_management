# Bug Tracker — ClientDesk

## Summary Counts (Post-Stabilization)

| Severity | Total | Fixed | Open / Awaiting Approval |
| -------- | ----- | ----- | ------------------------ |
| CRITICAL | 0     | 0     | 0                        |
| HIGH     | 1     | 1     | 0                        |
| MEDIUM   | 6     | 6     | 0 (`BUG-04` partially mitigated for serverless) |
| LOW      | 6     | 6     | 0                        |

---

## Findings & Resolution Status

### BUG-01 — `updateSettings()` Always Fails Zod Validation
- **Severity**: HIGH | **Status**: **FIXED**
- **Root Cause**: `updateSettings()` in `src/actions/settings.ts` omitted `companyName`, `companyEmail`, `companyWebsite`, `logoUrl`, and `whatsappNumber` when calling `settingsSchema.safeParse(...)`.
- **Fix Implemented**: Passed all 7 fields from `formData` into `settingsSchema.safeParse(...)`.
- **Verification**: `pnpm test` (`BUG-01 regression` test PASS).

### BUG-02 — Missing HTTP Security Headers
- **Severity**: MEDIUM | **Status**: **FIXED**
- **Root Cause**: `next.config.ts` did not configure `headers()`.
- **Fix Implemented**: Added `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and `Content-Security-Policy` in `next.config.ts`.
- **Verification**: Live `GET /login` on `127.0.0.1:3099` returned all 5 headers with 0 browser console/CSP errors.

### BUG-03 — Non-Transactional Multi-Step DB Writes
- **Severity**: MEDIUM | **Status**: **FIXED**
- **Root Cause**: `updateClient()` and `addContact()` executed multi-step mutations sequentially over `neon-http`.
- **Fix Implemented**: Wrapped multi-step writes in atomic `db.batch([...])` calls in `src/actions/clients.ts` and `src/actions/contacts.ts`.
- **Verification**: `pnpm exec tsc --noEmit`, `pnpm lint`, and `pnpm build` PASS.

### BUG-04 — In-Memory Login Rate Limiter Resets on Restart / Cold Start
- **Severity**: MEDIUM | **Status**: **PARTIALLY MITIGATED**
- **Root Cause**: Process-local `Map` in `src/lib/rate-limit.ts` had no stale-entry eviction and resets across restarts/cold starts.
- **Fix Implemented**: Added `pruneExpired()` eviction when `attempts.size > 100`. External store (Redis/Postgres) awaits infra approval.

### BUG-05 — No Automated Test Suite
- **Severity**: MEDIUM | **Status**: **FIXED**
- **Fix Implemented**: Added zero-dependency `tests/regression.mjs` and `"test": "node tests/regression.mjs"` in `package.json`.
- **Verification**: `pnpm test` — 10/10 passed.

### BUG-06 — Moderate Dependency Advisory in `esbuild`
- **Severity**: MEDIUM | **Status**: **FIXED**
- **Root Cause**: `esbuild <=0.24.2` pulled in by `drizzle-kit`.
- **Fix Implemented**: Added `"pnpm": { "overrides": { "esbuild": ">=0.25.0" } }` in `package.json` and updated `pnpm-lock.yaml`.
- **Verification**: `pnpm audit` reports `No known vulnerabilities found`.

### BUG-07 — Missing Focus Trap in `Modal` & Missing `<main>` Landmark in `AuthShell`
- **Severity**: MEDIUM | **Status**: **FIXED**
- **Fix Implemented**: Wrapped `AuthShell` content in `<main>` (`src/components/auth/auth-shell.tsx`); added `Tab`/`Shift+Tab` focus trapping and focus restoration in `Modal` (`src/components/ui/modal.tsx`).
- **Verification**: Playwright `/login` reported `landmarks: ["MAIN"]`.

### BUG-08 — `X-Powered-By: Next.js` Header Exposed
- **Severity**: LOW | **Status**: **FIXED**
- **Fix Implemented**: Set `poweredByHeader: false` in `next.config.ts`.
- **Verification**: Live `GET /login` returned `x-powered-by: null`.

### BUG-09 — Child-Record Mutations Omit `clientId` in `WHERE` Clause
- **Severity**: LOW | **Status**: **FIXED**
- **Fix Implemented**: Scoped child updates/deletes with `and(eq(table.id, id), eq(table.clientId, clientId))` in `links.ts`, `credentials.ts`, `contacts.ts`, `notes.ts`, and `invoices.ts`.

### BUG-10 — CSV Export Paid Total Includes Quotations
- **Severity**: LOW | **Status**: **FIXED**
- **Fix Implemented**: Filtered `invoice.kind === "invoice"` in `src/app/api/export/clients/route.ts`.

### BUG-11 — Export API Routes Do Not Write Audit Logs
- **Severity**: LOW | **Status**: **FIXED**
- **Fix Implemented**: Added `logAudit({ action: "export", ... })` in `src/app/api/export/backup/route.ts` and `src/app/api/export/clients/route.ts`.

### BUG-12 — `pdfBase64` Stored/Fetched Inline in Dashboard Query
- **Severity**: LOW | **Status**: **FIXED**
- **Fix Implemented**: Replaced `db.select().from(invoices)` in `getDashboardData()` (`src/lib/queries.ts`) with explicit column selection excluding `pdfBase64`.

### BUG-13 — Missing `"send"` Icon in Dashboard Recent Activity & `/robots.txt` 404
- **Severity**: LOW | **Status**: **FIXED**
- **Fix Implemented**: Added `send: Send` to `actionIcons` in `src/app/(app)/dashboard/page.tsx` and created `src/app/robots.ts` (`disallow: "/"`).
- **Verification**: Live `GET /robots.txt` returned `200 OK` with `Disallow: /`.
