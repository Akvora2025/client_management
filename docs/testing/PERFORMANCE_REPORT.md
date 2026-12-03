# Performance Report — ClientDesk

## Measured Production Bundle Size (`.next/static`)

| Asset Type | File Count | Total Size | Largest Chunks                                      |
| ---------- | ---------- | ---------- | --------------------------------------------------- |
| JavaScript | 23 chunks  | `990.2 KB` | `223.7 KB`, `133.4 KB`, `110.0 KB`, `62.3 KB`, `61.7 KB` |
| CSS        | —          | Inlined/Turbopack | Served via Next.js Turbopack CSS pipeline     |

## Measured Response Times (`http://127.0.0.1:3099`)

| Endpoint                         | Cold / Single Request | Notes                                    |
| -------------------------------- | --------------------- | ---------------------------------------- |
| `GET /` (unauthenticated)        | `124.67 ms`           | Middleware redirect to `/login`          |
| `GET /dashboard` (unauth)        | `5.87 ms`             | Middleware redirect                      |
| `GET /clients` (unauth)          | `4.46 ms`             | Middleware redirect                      |
| `GET /api/export/clients` (unauth)| `10.45 ms`           | Middleware redirect                      |
| `GET /login` (200 OK)            | `1160.17 ms`          | Cold SSR + `countUsers()` Neon HTTP query |

## Identified Performance Bottlenecks

1. **Cold/Repeated DB Round-Trip on `/login`** (`src/app/login/page.tsx`):
   - `countUsers()` queries `SELECT id FROM users` from Neon Postgres over HTTPS on every `/login` render, causing `~145 ms` average latency at 10 concurrent users and `~627 ms` at 100 concurrent users.
   - **Recommendation**: Use `SELECT count(*)` or cache user-existence check once an admin exists.
2. **Inline `pdfBase64` Storage in `invoices` Table** (`src/lib/db/schema.ts`, `src/lib/queries.ts`):
   - `getDashboardData()` runs `db.select().from(invoices)` fetching all columns including `pdfBase64`, even though PDFs are always regenerated on download/email (`src/app/api/invoices/[id]/pdf/route.ts`, `src/actions/invoices.ts`).
   - **Recommendation**: Select explicit columns in `getDashboardData()` and `GET /api/export/backup` (or drop `pdfBase64` storage).
3. **In-Memory Client Filtering** (`src/app/(app)/clients/page.tsx`):
   - Fetches all clients + services + invoices on every `/clients` load and filters in JS, bypassing `listClients(filters)` SQL filtering in `src/lib/queries.ts`.
4. **Full Table Scan on `countUsers()`** (`src/lib/auth.ts`):
   - Fetches all rows (`db.select({ id: users.id }).from(users)`) instead of `limit(1)` or `count()`.
