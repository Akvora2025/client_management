# Risks & Findings — ClientDesk

> **Note:** This document records issues, risks, and maintenance gaps identified during the codebase investigation. No application code was modified during this analysis.

---

## Summary Table

| ID  | Issue                                              | Severity | Area                     |
| --- | -------------------------------------------------- | -------- | ------------------------ |
| R1  | `updateSettings()` omits form fields in `safeParse` | High     | Settings (`src/actions/settings.ts`) |
| R2  | Non-transactional multi-step DB writes (`neon-http`) | Medium   | Actions / Database       |
| R3  | In-memory login rate limiter resets on restart     | Medium   | Security (`src/lib/rate-limit.ts`) |
| R4  | Child-record mutations do not scope by `clientId`  | Low      | Server Actions           |
| R5  | CSV export `paid` calculation includes quotations  | Low      | Export (`src/app/api/export/clients/route.ts`) |
| R6  | Export API routes do not write audit logs          | Low      | Audit / API Routes       |
| R7  | No automated test suite                            | Medium   | Testing                  |
| R8  | `pdfBase64` stored inline in Postgres `text` column | Low      | Database / Performance   |
| R9  | Dashboard `actionIcons` missing `"send"` action    | Low      | UI (`src/app/(app)/dashboard/page.tsx`) |
| R10 | Duplicate filtering logic in `ClientsPage` vs `listClients()` | Low | Queries / Pages       |
| R11 | Stray build/debug artifacts in repository root     | Low      | Repository hygiene       |

---

## Detailed Findings

### R1 — `updateSettings()` omits form fields in `safeParse()`

1. **Issue description**: In `src/actions/settings.ts` (lines 33–36), `settingsSchema` defines `appName`, `companyName` (required), `companyEmail`, `companyWebsite`, `logoUrl`, `whatsappNumber`, and `currency`. However, `updateSettings()` only passes `appName` and `currency` to `settingsSchema.safeParse(...)`.
2. **Affected files**:
   - `src/actions/settings.ts`
   - `src/components/settings/settings-form.tsx`
3. **Potential impact**: Submitting the Workspace Settings form always fails Zod validation on `companyName` (`Required`), preventing any workspace settings from being saved.
4. **Severity**: High
5. **Recommended solution**: Pass `companyName`, `companyEmail`, `companyWebsite`, `logoUrl`, and `whatsappNumber` from `formData` into `settingsSchema.safeParse({...})` in `updateSettings()`.

---

### R2 — Non-transactional multi-step database writes

1. **Issue description**: The database uses `@neondatabase/serverless` with `drizzle-orm/neon-http` (`src/lib/db/index.ts`), which is stateless over HTTP and does not support interactive transactions. Multi-step writes execute sequentially:
   - `updateClient()` (`src/actions/clients.ts`) deletes all `client_services` rows for a client and then inserts the new list.
   - `addContact()` (`src/actions/contacts.ts`) resets `isPrimary = false` on existing contacts before inserting the new primary contact.
2. **Affected files**:
   - `src/lib/db/index.ts`
   - `src/actions/clients.ts`
   - `src/actions/contacts.ts`
3. **Potential impact**: If the second query fails (e.g., transient network error or constraint failure), the client's service assignments could be wiped or no primary contact would remain set.
4. **Severity**: Medium
5. **Recommended solution**: Consider switching to `neon-serverless` (WebSocket pool) for transactional support on multi-step writes, or use `db.batch([...])` where supported by `neon-http`.

---

### R3 — In-memory login rate limiter resets on restart / cold start

1. **Issue description**: `src/lib/rate-limit.ts` stores failed login attempts in a process-local `Map<string, Entry>()` with no TTL eviction for non-blocked stale entries.
2. **Affected files**:
   - `src/lib/rate-limit.ts`
   - `src/actions/auth.ts`
3. **Potential impact**: In serverless deployments (e.g., Vercel) or across server restarts, rate-limit state is lost, allowing brute-force attempts to reset across cold starts/instances. Expired entries also remain in memory until that specific email is checked again.
4. **Severity**: Medium
5. **Recommended solution**: Acceptable for a single-instance VPS, but for serverless production deployments, back rate limiting with a persistent store (e.g., Redis/Upstash or a Postgres table).

---

### R4 — Child-record mutations do not verify `clientId` ownership in `WHERE` clauses

1. **Issue description**: Several server actions accept both `id` and `clientId` (e.g., `updateLink`, `deleteLink`, `updateCredential`, `deleteCredential`, `deleteContact`, `deleteNote`, `updateInvoice`, `markInvoicePaid`, `deleteInvoice`), but query/update/delete only by `eq(table.id, id)` while using `clientId` only for `revalidatePath()`.
2. **Affected files**:
   - `src/actions/links.ts`
   - `src/actions/credentials.ts`
   - `src/actions/contacts.ts`
   - `src/actions/notes.ts`
   - `src/actions/invoices.ts`
3. **Potential impact**: Low in a single-admin workspace, as only one trusted admin exists. However, if multi-tenant or role-based access is ever introduced, missing parent-child ownership checks would become an IDOR risk.
4. **Severity**: Low
5. **Recommended solution**: Scope child mutations with `and(eq(table.id, id), eq(table.clientId, clientId))`.

---

### R5 — CSV export `paid` calculation does not filter by `kind === "invoice"`

1. **Issue description**: In `src/app/api/export/clients/route.ts` (lines 41–48), `paid` sums all `client.invoices` with `status === "paid"` and all `advancePaid` values without checking `invoice.kind === "invoice"`. By contrast, `getDashboardData()`, `collectedTotal()`, and `ClientsPage` all filter `invoice.kind === "invoice"`.
2. **Affected files**:
   - `src/app/api/export/clients/route.ts`
3. **Potential impact**: If a quotation is ever marked `"paid"` or has a non-zero `advancePaid`, CSV export totals will diverge from the Dashboard and Clients page.
4. **Severity**: Low
5. **Recommended solution**: Reuse `collectedTotal()` from `src/lib/invoice-payments.ts` or add `invoice.kind === "invoice"` filtering in the CSV export route.

---

### R6 — Export API routes do not write audit log entries

1. **Issue description**: `GET /api/export/backup` and `GET /api/export/clients` do not call `logAudit({ action: "export", ... })`, even though `"export"` is a supported audit action in `src/lib/audit.ts`, `src/app/(app)/audit/page.tsx`, and `AGENTS.md`.
2. **Affected files**:
   - `src/app/api/export/backup/route.ts`
   - `src/app/api/export/clients/route.ts`
3. **Potential impact**: Data exports (including full JSON backups containing encrypted credential blobs) are not recorded in the activity log.
4. **Severity**: Low
5. **Recommended solution**: Call `logAudit({ actorEmail: session.email, action: "export", ... })` in both export routes.

---

### R7 — No automated test suite

1. **Issue description**: `package.json` has no `test` script, and no unit, integration, or E2E tests exist in the repository.
2. **Affected files**:
   - `package.json`
3. **Potential impact**: Regressions in billing math (`invoice-payments.ts`), encryption (`crypto.ts`), PDF generation, or server actions can only be caught manually or via `pnpm build` / `pnpm lint`.
4. **Severity**: Medium
5. **Recommended solution**: Add a test runner (e.g., Vitest) starting with unit tests for `src/lib/crypto.ts`, `src/lib/invoice-payments.ts`, `src/lib/rate-limit.ts`, and `src/lib/utils.ts`.

---

### R8 — `pdfBase64` stored inline in Postgres `text` column

1. **Issue description**: `invoices.pdfBase64` stores generated PDFs as base64 strings directly in the `invoices` table, yet both `sendInvoiceEmail()` (`src/actions/invoices.ts`) and `GET /api/invoices/[id]/pdf` (`src/app/api/invoices/[id]/pdf/route.ts`) always regenerate the PDF anyway. Additionally, `GET /api/export/backup` includes `invoices` rows verbatim (including `pdfBase64`).
2. **Affected files**:
   - `src/lib/db/schema.ts`
   - `src/actions/invoices.ts`
   - `src/app/api/invoices/[id]/pdf/route.ts`
   - `src/app/api/export/backup/route.ts`
3. **Potential impact**: Increases database storage, query payload size (e.g., `getDashboardData()` runs `db.select().from(invoices)`), and JSON backup size unnecessarily.
4. **Severity**: Low
5. **Recommended solution**: Select explicit columns in `getDashboardData()` / backup exports (omitting `pdfBase64`), or remove `pdfBase64` storage if PDFs are always generated on demand.

---

### R9 — Dashboard `actionIcons` missing `"send"` action

1. **Issue description**: In `src/app/(app)/dashboard/page.tsx` (lines 44–51), `actionIcons` maps `create`, `update`, `delete`, `reveal`, `login`, and `export`, omitting `send` (which is mapped in `src/app/(app)/audit/page.tsx`).
2. **Affected files**:
   - `src/app/(app)/dashboard/page.tsx`
3. **Potential impact**: Email-send audit entries fall back to the generic `Activity` icon on the dashboard's Recent Activity card.
4. **Severity**: Low
5. **Recommended solution**: Add `send: Send` (from `lucide-react`) to `actionIcons` in `src/app/(app)/dashboard/page.tsx`.

---

### R10 — Duplicate client filtering logic

1. **Issue description**: `listClients(filters)` in `src/lib/queries.ts` implements SQL-level filtering for `search`, `status`, and `tag`, but `src/app/(app)/clients/page.tsx` calls `listClients()` with no arguments and re-implements filtering in memory.
2. **Affected files**:
   - `src/lib/queries.ts`
   - `src/app/(app)/clients/page.tsx`
3. **Potential impact**: All clients and their services/invoices are fetched on every `/clients` page load regardless of filter parameters.
4. **Severity**: Low
5. **Recommended solution**: Either pass filters to `listClients()` (while still computing the available tag list) or remove unused filter logic if in-memory filtering is intentional for tag extraction.

---

### R11 — Stray build/debug artifacts in repository root

1. **Issue description**: The repository root contains `test-invoice.pdf`, `tsc-out.txt`, and `tsc-output.txt`.
2. **Affected files**:
   - `test-invoice.pdf`
   - `tsc-out.txt`
   - `tsc-output.txt`
3. **Potential impact**: Clutters the repository root if accidentally committed.
4. **Severity**: Low
5. **Recommended solution**: Verify whether they are tracked in git and remove or add to `.gitignore` as appropriate.
