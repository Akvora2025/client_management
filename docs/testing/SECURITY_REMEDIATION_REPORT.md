# Security Remediation Report — ClientDesk

## Remediations Implemented

1. **HTTP Security Headers (`BUG-02`)**: Added `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, and `Content-Security-Policy` in `next.config.ts`. Verified via live `GET /login` and Playwright (0 CSP errors).
2. **Server Fingerprinting (`BUG-08`)**: Set `poweredByHeader: false` in `next.config.ts`. Verified `X-Powered-By` is `null`.
3. **Child-Record Scoping (`BUG-09`)**: Added `clientId` constraint to `WHERE` clauses on child-record updates/deletes in `links.ts`, `credentials.ts`, `contacts.ts`, `notes.ts`, and `invoices.ts`.
4. **Export Audit Trail (`BUG-11`)**: Added `logAudit({ action: "export", ... })` to `GET /api/export/backup` and `GET /api/export/clients`.
5. **Rate Limiter Memory Hygiene (`BUG-04` partial)**: Added `pruneExpired()` in `src/lib/rate-limit.ts`.
6. **Crawler Control (`BUG-13`)**: Added `src/app/robots.ts` (`Disallow: /`).

## Remaining Security Risks

- **Multi-instance Rate Limiting (`BUG-04`)**: In-memory `Map` resets on server restart/cold start; requires Redis/Postgres if deployed across multiple serverless instances.
- **Dev Dependency Advisory (`BUG-06`)**: `esbuild <=0.24.2` moderate advisory in `drizzle-kit` (dev-only).
