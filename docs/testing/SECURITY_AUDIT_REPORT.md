# Security Audit Report — ClientDesk

## Methodology

Evaluated against OWASP Top 10 (2021) using source code inspection, live HTTP header inspection (`http://127.0.0.1:3099`), unit verification of cryptographic/auth primitives, and `pnpm audit`.

## Security Controls Verified (Strengths)

- **Password Hashing**: `bcryptjs` with cost factor `12` (`src/actions/auth.ts`, `src/actions/settings.ts`).
- **Session Cookies**: `httpOnly: true`, `sameSite: "lax"`, `secure: process.env.NODE_ENV === "production"`, 7-day expiry (`src/lib/session.ts`).
- **JWT Verification**: HS256 via `jose` with explicit `algorithms: ["HS256"]` (`src/lib/jwt.ts`).
- **Credential Encryption at Rest**: AES-256-GCM with 12-byte random IV and 16-byte auth tag per secret; plaintext passwords excluded from SSR page payloads (`src/lib/crypto.ts`, `src/actions/credentials.ts`).
- **Route & Action Guards**: `src/proxy.ts` guards routes; every mutating server action calls `requireSession()`; API routes call `getSession()`.
- **Email HTML Escaping**: `src/lib/email-template.ts` escapes `& < > " '` in all dynamic fields (`UT-08` PASS).

## Discovered Vulnerabilities & Risks

### SEC-01 — Missing HTTP Security Headers (MEDIUM)
- **Affected**: `next.config.ts`, `src/proxy.ts`
- **Evidence**: Live `GET /login` response headers had `content-security-policy: null`, `x-frame-options: null`, `x-content-type-options: null`, `strict-transport-security: null`, `referrer-policy: null`, `permissions-policy: null`.
- **Impact**: Increased exposure to clickjacking, MIME-sniffing, and XSS amplification.
- **Mitigation**: Configure standard security headers in `next.config.ts` `headers()`.

### SEC-02 — `X-Powered-By: Next.js` Header Exposed (LOW)
- **Affected**: `next.config.ts`
- **Evidence**: Live `GET /login` returned `x-powered-by: Next.js`.
- **Mitigation**: Set `poweredByHeader: false` in `next.config.ts`.

### SEC-03 — In-Memory Login Rate Limiter Resets on Restart / Serverless Cold Start (MEDIUM)
- **Affected**: `src/lib/rate-limit.ts`, `src/actions/auth.ts`
- **Impact**: Brute-force protection (5 attempts / 15 min) is per-process and resets across restarts or serverless instances. Also lacks periodic eviction for expired non-blocked entries.
- **Mitigation**: Back rate limiting with Redis/Upstash or a Postgres table in serverless deployments.

### SEC-04 — Child-Record Mutations Lack `clientId` Ownership Check in `WHERE` (LOW)
- **Affected**: `src/actions/links.ts`, `credentials.ts`, `contacts.ts`, `notes.ts`, `invoices.ts`
- **Impact**: Low in a single-admin workspace, but would become an IDOR risk if multi-tenancy is ever added.
- **Mitigation**: Scope queries with `and(eq(table.id, id), eq(table.clientId, clientId))`.

### SEC-05 — Missing Audit Logging on Export API Routes (LOW)
- **Affected**: `src/app/api/export/backup/route.ts`, `src/app/api/export/clients/route.ts`
- **Impact**: Full JSON backups (containing encrypted credential blobs) and CSV client exports are not recorded in `audit_logs`.
- **Mitigation**: Call `logAudit({ action: "export", ... })` in both routes.

### SEC-06 — Dependency Advisory in `esbuild` (MODERATE)
- **Affected**: `pnpm-lock.yaml` (`esbuild <=0.24.2`, dev/tooling dependency)
- **Evidence**: `pnpm audit --json` reported 1 moderate advisory (*esbuild enables any website to send any requests to the development server and read the response*).
- **Mitigation**: Upgrade `drizzle-kit` / `esbuild` to `>=0.25.0` when available.
