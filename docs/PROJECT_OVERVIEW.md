# Project Overview — ClientDesk

## What the Application Does

ClientDesk is a **single-admin client management workspace** designed for freelancers, solo developers, and small agencies. It provides a unified interface to manage the full lifecycle of client relationships: onboarding, service tracking, project platform links, encrypted credential storage, invoicing, and activity logging.

## Who Uses It

- **Primary user**: A single administrator (business owner / freelancer / agency lead).
- **No multi-user support**: Only one admin account exists. The `/setup` page creates it on first run; subsequent visits redirect to login.
- **End clients**: Clients never log in. They receive invoice/quotation emails sent by the admin.

## Main Modules

### 1. Client Management
- Create, update, delete clients with name, phone, email, location, notes, status, and tags.
- Five lifecycle statuses: `lead` → `active` → `paused` → `completed` → `archived`.
- Tags for ad-hoc categorization (comma-separated, max 12 per client).
- Search by name, email, phone, or location; filter by status or tag.
- CSV export of the full client list.

### 2. Service Catalog
- A global catalog of reusable services (e.g., "Website Development", "SEO") with default prices.
- Services are assigned to clients with per-client pricing, status, and optional expiry dates.
- Deletion is blocked if a service is still assigned to any client (`onDelete: restrict`).

### 3. Project Platforms & Links
- Per-client links for repositories, deployments, live URLs, domains, and hosting.
- Optional renewal/expiry dates tracked and surfaced on the dashboard.

### 4. Credential Manager
- Stores platform login credentials (email/username + encrypted password) per client.
- Passwords are encrypted with **AES-256-GCM** at rest using `CREDENTIAL_ENCRYPTION_KEY`.
- Plaintext is never sent in page data — only revealed via a dedicated `revealCredential()` server action.
- Every reveal is audit-logged.
- Password health check identifies credentials not rotated in 180+ days.
- Built-in strong password generator.

### 5. Invoices & Quotations
- Create invoices or quotations with line items, amounts, advance payments, due dates.
- Statuses: `paid`, `pending`, `overdue`.
- Server-side PDF generation (pdf-lib, A4 format, Unicode font support).
- Email invoices with PDF attachment via SMTP (Nodemailer).
- Client-side download with optional File System Access API folder picker.
- Dashboard shows collected vs. outstanding totals.

### 6. Notes & Activity Timeline
- Per-client timeline of notes, calls, emails, meetings, and tasks.
- Each entry has a type, optional title, body, and occurred-at timestamp.

### 7. Contacts
- Additional contact people per client (beyond the client's own email/phone).
- One contact can be marked as primary.

### 8. Dashboard
- Client counts (total, active).
- Project value, collected, outstanding amounts.
- Upcoming renewals (services, domains, invoices due within 45 days).
- Six-month revenue chart (paid invoices).
- Recent clients and recent activity.
- Service breakdown (most-used services).

### 9. Audit Log
- Every create, update, delete, reveal, login, export, and send action is logged.
- Viewable on the Activity page; clearable by the admin.

### 10. Settings
- Workspace name, company details, logo URL, WhatsApp number, currency.
- SMTP configuration (host, port, user, password — encrypted at rest).
- Test email functionality.
- Password change.

## External Integrations

| Integration     | Purpose                        | Library        | Configuration             |
| --------------- | ------------------------------ | -------------- | ------------------------- |
| Neon Postgres   | Primary database               | `@neondatabase/serverless` + `drizzle-orm` | `DATABASE_URL` env var |
| SMTP server     | Sending invoice/quotation emails | `nodemailer`  | Settings page or env vars |
| Google Fonts    | Geist Sans / Geist Mono (web) + Noto Sans (PDF) | Next.js font + local TTF | `public/fonts/` |

## Major Architectural Decisions

1. **Server Actions over API routes**: All mutations use Next.js Server Actions (`"use server"`), not REST APIs. The only API routes are for file downloads (PDF, CSV, JSON backup).

2. **No client-side state management library**: State is managed via React server components, `useActionState` for form submissions, and `useState`/`useEffect` for local UI state. No Redux, Zustand, or React Query.

3. **Custom UI components**: All UI primitives (`Button`, `Card`, `Modal`, `Badge`, etc.) are hand-built with Tailwind CSS v4 — no shadcn/ui, Radix, or MUI.

4. **Singleton settings row**: The `settings` table uses a fixed `id = 1` row with upsert logic.

5. **Encrypted credentials**: Credential passwords are AES-256-GCM encrypted before database storage, with the encryption key stored separately as an environment variable.

6. **In-memory rate limiting**: Login rate limiting uses a server-side `Map` — resets on server restart. Acceptable for single-admin use case.

7. **Neon HTTP driver**: Uses the stateless HTTP driver (`neon-http`), not WebSocket. Each query is an independent HTTP request. No connection pooling or transactions.
