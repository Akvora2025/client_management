# Test Cases — ClientDesk

## A. Unit & Business Logic Test Cases

| ID    | Module / Feature         | Objective                                                 | Status |
| ----- | ------------------------ | --------------------------------------------------------- | ------ |
| UT-01 | `src/lib/crypto.ts`      | AES-256-GCM roundtrip (ASCII, Unicode/emoji, empty)       | PASS   |
| UT-02 | `src/lib/crypto.ts`      | Reject tampered auth tag / ciphertext                     | PASS   |
| UT-03 | `src/lib/crypto.ts`      | `generatePassword(20)` length & `passwordStrength()`      | PASS   |
| UT-04 | `src/lib/rate-limit.ts`  | Block on 5th failed attempt, reset on `clearRateLimit()`  | PASS   |
| UT-05 | `src/lib/jwt.ts`         | Sign & verify HS256 JWT; reject tampered/null/empty token | PASS   |
| UT-06 | `src/lib/invoice-payments.ts` | Paid, pending, advance, quotation exclusion, clamping | PASS   |
| UT-07 | `src/lib/invoice-design.ts` | Watermark visibility & status badge mapping             | PASS   |
| UT-08 | `src/lib/email-template.ts` | Escape HTML/XSS payloads in email subject/body/items    | PASS   |
| UT-09 | `src/lib/utils.ts`       | Null/invalid numbers, dates, URLs, initials               | PASS   |

## B. PDF Generation Test Cases

| ID     | Scenario                       | Expected Result                                      | Status |
| ------ | ------------------------------ | ---------------------------------------------------- | ------ |
| PDF-01 | Paid invoice (4 services)      | 1 page, diagonal `COMPLETELY PAID` watermark         | PASS   |
| PDF-02 | Pending invoice with advance   | 1 page, `PENDING` badge, no watermark                | PASS   |
| PDF-03 | Overdue invoice (1 service)    | 1 page, `OVERDUE` badge, no watermark                | PASS   |
| PDF-04 | Paid invoice (5 services)      | 1 page, clean layout without overlap                 | PASS   |
| PDF-05 | Paid invoice (15 services)     | 2 pages, repeated `SERVICE (CONTINUED)` header       | PASS   |
| PDF-06 | Paid invoice (32 services)     | 3 pages, wrapped long names, summary on final page   | PASS   |

## C. Route Guard, API & Security Test Cases

| ID     | Endpoint / Route                         | Objective                                  | Status |
| ------ | ---------------------------------------- | ------------------------------------------ | ------ |
| API-01 | `GET /` (unauthenticated)                | 307 redirect to `/login`                   | PASS   |
| API-02 | `GET /dashboard` (unauthenticated)       | 307 redirect to `/login?next=%2Fdashboard` | PASS   |
| API-03 | `GET /clients` (unauthenticated)         | 307 redirect to `/login?next=%2Fclients`   | PASS   |
| API-04 | `GET /services` (unauthenticated)        | 307 redirect to `/login?next=%2Fservices`  | PASS   |
| API-05 | `GET /settings` (unauthenticated)        | 307 redirect to `/login?next=%2Fsettings`  | PASS   |
| API-06 | `GET /audit` (unauthenticated)           | 307 redirect to `/login?next=%2Faudit`     | PASS   |
| API-07 | `GET /api/export/backup` (unauth)        | 307 redirect to `/login`                   | PASS   |
| API-08 | `GET /api/export/clients` (unauth)       | 307 redirect to `/login`                   | PASS   |
| API-09 | `GET /api/invoices/[id]/pdf` (unauth)    | 307 redirect to `/login`                   | PASS   |
| API-10 | `GET /login`                             | 200 OK                                     | PASS   |
| SEC-01 | HTTP security headers on `/login`        | CSP, XFO, XCTO, HSTS, Referrer-Policy set  | FAIL   |
| SEC-02 | `X-Powered-By` header disclosure         | Header suppressed                          | FAIL   |
| SEC-03 | `pnpm audit` dependency scan             | Zero known vulnerabilities                 | FAIL   |

## D. Browser, Accessibility & Static Analysis Test Cases

| ID     | Check                                    | Objective                                  | Status |
| ------ | ---------------------------------------- | ------------------------------------------ | ------ |
| QA-01  | `pnpm exec tsc --noEmit`                 | 0 TypeScript errors                        | PASS   |
| QA-02  | `pnpm lint`                              | 0 ESLint errors/warnings                   | PASS   |
| QA-03  | `pnpm build`                             | Clean production build                     | PASS   |
| A11Y-01| `/login` form labels & `alt` text        | All visible inputs labeled, images have alt| PASS   |
| A11Y-02| `/login` landmark regions (`<main>`)     | At least one `<main>` landmark             | FAIL   |
| COMP-01| `/login` at `360x800` mobile viewport    | Zero horizontal overflow                   | PASS   |
| E2E-01 | Authenticated CRUD & SMTP email flow     | End-to-end DB + email verification         | BLOCKED |
