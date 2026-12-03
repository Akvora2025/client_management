# Test Execution Report — ClientDesk

## Execution Summary

- **Total Planned Test Cases**: 35
- **Executed**: 34 (1 blocked — authenticated E2E CRUD/SMTP against live user DB)
- **Passed**: 30
- **Failed**: 4 (`SEC-01` missing security headers, `SEC-02` `X-Powered-By` exposed, `SEC-03` 1 moderate `esbuild` advisory, `A11Y-02` missing `<main>` landmark on `AuthShell`)
- **Blocked**: 1 (`E2E-01` — no isolated staging database/test credentials; skipped to protect real data)

## Static & Build Verification

| Command                    | Exit Code | Result | Notes                            |
| -------------------------- | --------- | ------ | -------------------------------- |
| `pnpm exec tsc --noEmit`   | `0`       | PASS   | Zero TypeScript errors           |
| `pnpm lint`                | `0`       | PASS   | Zero ESLint errors or warnings   |
| `pnpm build`               | `0`       | PASS   | Next.js 16.4.6 Turbopack build   |
| `pnpm audit --json`        | `1`       | FAIL   | 1 moderate (`esbuild <=0.24.2`)  |

## Unit & Validation Execution (`scratch/run-unit-tests.mjs`)

All 9 unit test suites (`UT-01` through `UT-09`) passed with exit code `0`:
- AES-256-GCM encryption/decryption & tamper detection
- Password generator & strength calculation
- In-memory rate limiter (5-attempt block + reset)
- HS256 JWT signing, verification, and tamper rejection
- Invoice payment math (`collectedTotal`, `outstandingTotal`, `paidServiceMap`)
- Watermark & status badge logic
- Email HTML escaping against `<script>` and `<img onerror>` XSS payloads
- Utility edge cases (`toNumber`, `formatDate`, `normalizeUrl`, `initials`)

## Live Server Execution (`http://127.0.0.1:3099`)

- All 9 unauthenticated protected routes and API endpoints returned `307` redirecting to `/login`.
- `/login` returned `200 OK` (`16,457` bytes HTML).
- `/robots.txt` and `/sitemap.xml` returned `404`.
- Playwright Chromium on `/login`: `0` console errors, `0` warnings, `0` horizontal overflow at `360x800`.
