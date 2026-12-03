# Testing Strategy — ClientDesk

## 1. Scope & Objectives

This testing strategy covers **ClientDesk** (`d:\client_management`), a single-admin Next.js 16 (App Router) CRM with Drizzle ORM, Neon Postgres, AES-256-GCM credential encryption, server-side PDF generation (`pdf-lib`), and SMTP email delivery (`nodemailer`).

The objective is to provide an evidence-based quality, security, performance, scalability, accessibility, and production-readiness assessment without modifying production business logic or user data.

## 2. Test Environment

| Component        | Observed Environment                                         |
| ---------------- | ------------------------------------------------------------ |
| OS / Runtime     | Windows, Node.js `v24.19.0`, `pnpm@10.18.0`                  |
| Framework        | Next.js `16.4.6` (Turbopack), React `19.3.0`, TypeScript `5` |
| Database         | Neon Postgres (`@neondatabase/serverless` HTTP driver)       |
| Test Runner      | None installed in `package.json` (used Node `assert/strict` + TypeScript transpiler for isolated unit tests) |
| Browser Engine   | Chromium via Playwright MCP                                  |
| Live Test Server | Local production build (`pnpm start -p 3099` on `127.0.0.1`) |

## 3. Safety & Execution Rules

- **No destructive DB writes**: Live authenticated CRUD mutations against the configured Neon database were not executed to avoid altering or deleting user data.
- **Isolated secrets for unit tests**: Crypto and JWT tests used ephemeral in-memory test keys (`process.env.SESSION_SECRET`, `process.env.CREDENTIAL_ENCRYPTION_KEY`) without reading `.env.local`.
- **Safe local load testing**: Concurrency tests ran strictly against `http://127.0.0.1:3099` on read-only/redirect paths (`/login`, unauthenticated `/api/export/clients`), capping at 100 concurrent workers.
- **No unrequested fixes**: Discovered bugs are documented in `BUG_TRACKER.md` and `FINAL_QUALITY_ASSESSMENT.md` without modifying application source code.
