# ClientDesk

A single-admin client management workspace: clients, services and pricing, project
platform links, an encrypted credential manager, invoices, notes and an activity log.

Built with Next.js 16 (App Router), TypeScript, Tailwind CSS v4, Drizzle ORM and
Neon Postgres.

## Architecture overview

ClientDesk is a **monolithic full-stack Next.js 16 (App Router)** application:

- **Server Components & Pages** (`src/app/(app)/`) handle data loading directly via `src/lib/queries.ts`.
- **Server Actions** (`src/actions/`) handle all mutations with Zod validation, session checks (`requireSession()`), audit logging (`logAudit()`), and cache revalidation (`revalidatePath()`).
- **API Routes** (`src/app/api/`) are GET-only endpoints for file downloads (invoice PDFs, CSV client export, JSON backup).
- **Middleware** (`src/proxy.ts`) protects all authenticated routes using an `httpOnly` JWT session cookie.

For detailed diagrams and module dependencies, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Tech stack

| Layer          | Technology                                        |
| -------------- | ------------------------------------------------- |
| Framework      | Next.js 16.4.6 (App Router, Turbopack)            |
| Language       | TypeScript 5, React 19.3                          |
| Styling        | Tailwind CSS v4 (`@tailwindcss/turbopack`)        |
| Database       | Neon Postgres (`@neondatabase/serverless` HTTP)   |
| ORM            | Drizzle ORM 0.45 + Drizzle Kit 0.31               |
| Auth           | `jose` (HS256 JWT), `bcryptjs` (cost 12)          |
| Validation     | Zod 4                                             |
| PDF & Email    | `pdf-lib` + `@pdf-lib/fontkit`, `nodemailer`      |
| UI & Icons     | Custom UI primitives, `lucide-react`, `sonner`, `cmdk` |
| Package Mgr    | pnpm 10.18                                        |

## Features

- **Clients** — name, phone, email, location, status, tags, multiple services with
  per-service prices and a summed project total. Search, filter by status/tag, CSV export.
- **Platforms** — GitHub repo, Vercel/deployment project, live URL, purchased domain and
  hosting links, with optional renewal dates.
- **Credential manager** — platform, login email/username and password. Passwords are
  encrypted with AES-256-GCM before they reach the database and are only decrypted on an
  explicit reveal or copy. Every reveal is written to the audit log.
- **Invoices** — paid/pending/overdue status, due dates, method and reference, with
  collected and outstanding totals.
- **Notes & activity** — timeline of notes, calls, emails, meetings and tasks.
- **Contacts** — extra people per client, with a primary contact flag.
- **Dashboard** — client counts, project value, collected/outstanding, upcoming
  renewals, six-month revenue chart, recent clients and recent activity.
- **Extras** — dark mode, ⌘K command palette, password health check, service catalog,
  full JSON backup, responsive layout.

## Getting started

### Prerequisites

- **Node.js** 20+ (matching `@types/node` ^20)
- **pnpm** 10.18 (`packageManager` in `package.json`)
- A **PostgreSQL** database (Neon serverless Postgres recommended)

### 1. Install dependencies

```bash
pnpm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env.local` and fill in the values:

```bash
cp .env.example .env.local
```

| Variable                   | Description                                                       |
| -------------------------- | ----------------------------------------------------------------- |
| `DATABASE_URL`             | Neon (or any Postgres) connection string, e.g. with `sslmode=require` |
| `SESSION_SECRET`           | Random secret used to sign the session JWT                        |
| `CREDENTIAL_ENCRYPTION_KEY`| Random 32-byte base64 key used for AES-256-GCM encryption         |
| `SMTP_HOST`                | *(Optional)* SMTP server host (overridden by in-app Settings)     |
| `SMTP_PORT`                | *(Optional)* SMTP server port (default `587`)                     |
| `SMTP_USER`                | *(Optional)* SMTP login username                                  |
| `SMTP_PASS`                | *(Optional)* SMTP password / app password                         |
| `SMTP_FROM`                | *(Optional)* Sender display name and email address                |

Generate the two secrets with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

> Keep `CREDENTIAL_ENCRYPTION_KEY` safe and unchanged. If it is lost or changed,
> saved passwords can no longer be decrypted.

### 3. Create the database tables

```bash
pnpm db:push
```

Use `pnpm db:generate` + `pnpm db:migrate` instead if you prefer versioned migrations.

### 4. Run the app

```bash
pnpm dev
```

Open <http://localhost:3000>. On first run you will be redirected to `/setup` to create
the single admin account, then to the dashboard.

## Scripts

| Script            | Purpose                              |
| ----------------- | ------------------------------------ |
| `pnpm dev`        | Start the dev server                 |
| `pnpm build`      | Production build                     |
| `pnpm start`      | Start the production server          |
| `pnpm lint`       | Run ESLint                           |
| `pnpm db:generate`| Generate SQL migrations from schema  |
| `pnpm db:migrate` | Apply generated migrations           |
| `pnpm db:push`    | Push the schema directly to the DB   |
| `pnpm db:studio`  | Open Drizzle Studio                  |

## Data model

| Table             | Purpose                                        |
| ----------------- | ---------------------------------------------- |
| `users`           | The single admin account                       |
| `clients`         | Core client record, status and tags            |
| `contacts`        | Additional people per client                   |
| `services`        | Reusable service catalog with default prices   |
| `client_services` | Services bought by a client, with price/expiry |
| `project_links`   | Repos, deployments, live URLs, domains, hosting|
| `credentials`     | Encrypted platform logins                      |
| `invoices`        | Payment records and status                     |
| `client_notes`    | Notes/activity timeline                        |
| `audit_logs`      | Every create/update/delete/reveal/login        |
| `settings`        | Workspace name and currency                    |

## Security notes

- Session cookies are `httpOnly`, `sameSite=lax`, and `secure` in production.
- Passwords are hashed with bcrypt (cost 12).
- Credential passwords are encrypted at rest; the app never sends them to the browser
  in page data. They are fetched only on reveal/copy via a server action.
- Login attempts are rate limited and audited.
- JSON backups contain encrypted password blobs — restoring them requires the same
  `CREDENTIAL_ENCRYPTION_KEY`.

## Deployment

Deploy to any Node host that supports Next.js (Vercel, a VPS, etc.). Set the three
required environment variables (`DATABASE_URL`, `SESSION_SECRET`, `CREDENTIAL_ENCRYPTION_KEY`)
in the host's dashboard, run `pnpm db:push` (or `pnpm db:migrate`) against
the production database, then run `pnpm build` and `pnpm start`.

## Testing & verification

There is currently no automated test suite configured in `package.json`. Verify changes with:

```bash
pnpm lint    # ESLint checks (core-web-vitals + TypeScript)
pnpm build   # Next.js production build and TypeScript type checking
```

## Project structure

```text
src/
├── proxy.ts            # Route-level JWT authentication middleware
├── actions/            # Next.js Server Actions (all mutations)
├── app/
│   ├── (app)/          # Authenticated pages (dashboard, clients, services, settings, audit)
│   ├── api/            # GET-only export & PDF download routes
│   ├── login/          # Sign-in page
│   └── setup/          # First-run admin account setup
├── components/         # React components and custom UI primitives (components/ui/)
└── lib/                # DB schema/connection, queries, auth, crypto, PDF, mailer, utils
```

For a complete file-by-file breakdown, see [docs/PROJECT_STRUCTURE.md](docs/PROJECT_STRUCTURE.md).

## Documentation

Detailed technical documentation is maintained in [`docs/`](docs/):

- [AGENTS.md](AGENTS.md) — Primary AI agent instructions, rules, and safe modification workflow
- [docs/PROJECT_OVERVIEW.md](docs/PROJECT_OVERVIEW.md) — Purpose, modules, and architectural decisions
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — System architecture, data flows, and Mermaid diagrams
- [docs/PROJECT_STRUCTURE.md](docs/PROJECT_STRUCTURE.md) — Directory layout and where to implement changes
- [docs/DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md) — Drizzle tables, enums, relations, and ER diagram
- [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md) — Server actions and GET API route contracts
- [docs/AUTHENTICATION_FLOW.md](docs/AUTHENTICATION_FLOW.md) — JWT sessions, rate limiting, encryption, and audit logging
- [docs/DEVELOPMENT_GUIDELINES.md](docs/DEVELOPMENT_GUIDELINES.md) — Coding conventions, patterns, and feature checklist
- [docs/RISKS_AND_FINDINGS.md](docs/RISKS_AND_FINDINGS.md) — Known issues, risks, and recommended improvements
