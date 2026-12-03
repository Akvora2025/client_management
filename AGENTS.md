<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

---

# ClientDesk — AI Agent Project Instructions

> **This is the primary instruction file for every AI agent working on this project.**
> Read it completely before performing any task.

## A. Project Identity

| Field           | Value                                                              |
| --------------- | ------------------------------------------------------------------ |
| **Name**        | ClientDesk                                                         |
| **Purpose**     | Single-admin client management workspace for freelancers/agencies  |
| **Domain**      | CRM — clients, services, invoices, credentials, project links      |
| **Stack**       | Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 · Drizzle ORM · Neon Postgres |
| **Architecture**| Monolithic full-stack Next.js — no separate backend service         |
| **Auth model**  | Single admin account; JWT session cookie; bcrypt passwords          |
| **Package mgr** | pnpm 10.18                                                         |

### Core modules

| Module              | Location                     | Purpose                                           |
| ------------------- | ---------------------------- | ------------------------------------------------- |
| Database schema     | `src/lib/db/schema.ts`       | Drizzle tables, enums, relations, inferred types   |
| DB connection       | `src/lib/db/index.ts`        | Neon HTTP driver, singleton, resilient fetch        |
| Server actions      | `src/actions/*.ts`           | All mutations (create/update/delete)                |
| Data queries        | `src/lib/queries.ts`         | Read-only database queries for pages                |
| Auth & session      | `src/lib/auth.ts`, `session.ts`, `jwt.ts` | Session management, JWT sign/verify |
| Middleware (proxy)  | `src/proxy.ts`               | Route-level auth guard (redirect unauthenticated)   |
| Encryption          | `src/lib/crypto.ts`          | AES-256-GCM for credential passwords               |
| PDF generation      | `src/lib/invoice-pdf.ts`     | Server-side invoice/quotation PDF via pdf-lib        |
| Email               | `src/lib/mailer.ts`, `email-template.ts` | Nodemailer SMTP; HTML email templates  |
| Constants & types   | `src/lib/constants.ts`, `client-types.ts`, `action-state.ts` | Shared enums, view types, action return type |
| Utilities           | `src/lib/utils.ts`           | `cn()`, `formatMoney()`, `formatDate()`, date helpers |
| Rate limiting       | `src/lib/rate-limit.ts`      | In-memory per-email login rate limiter              |
| Settings            | `src/lib/settings.ts`        | Workspace-wide settings (cached, singleton row)     |

---

## B. Mandatory Documentation Reading Instructions

**MANDATORY RULE FOR EVERY AI AGENT:**

Before performing ANY task involving this project, you MUST:

1. Read this `AGENTS.md` file completely.
2. Read `README.md` for project overview and setup.
3. Read the relevant docs in `docs/` for the module you are changing.
4. Inspect the existing implementation related to the requested task.
5. Understand the dependencies and impact of the requested change.
6. Identify existing functionality that could be affected.

Do not start modifying, creating, deleting, or refactoring code before completing these steps.

If the task involves multiple modules, read the documentation for every affected module.

If documentation is missing or outdated, investigate the actual source code before making decisions.

**Never treat documentation as more authoritative than verified current source code.**

---

## C. Critical Development Rules

### RULE 1 — PRESERVE EXISTING FUNCTIONALITY

Never remove, replace, or break existing functionality unless explicitly requested.

### RULE 2 — NO UNNECESSARY REWRITING

Do not rewrite entire files, modules, or components when a targeted change is sufficient.

### RULE 3 — FOLLOW EXISTING ARCHITECTURE

Follow the current architecture, coding conventions, folder structure, and implementation patterns. Key patterns:

- **Server Actions** for all mutations (`"use server"` in `src/actions/*.ts`).
- **Zod schemas** for all input validation.
- **`requireSession()`** at the start of every mutating action.
- **`logAudit()`** after every create/update/delete/reveal/send/export.
- **`revalidatePath()`** after mutations to bust the Next.js cache.
- **`getDb()`** singleton — never construct a new Drizzle instance.
- **Server Components** by default; `"use client"` only where state/effects are needed.
- **Custom UI components** in `src/components/ui/` — no third-party component library.

### RULE 4 — INVESTIGATE BEFORE MODIFYING

Before changing any file, understand:
- What the file does.
- Which modules depend on it.
- Which other files it communicates with.
- What could break if it changes.

### RULE 5 — AVOID DUPLICATE IMPLEMENTATIONS

Reuse existing components, utilities, services, hooks, and functions. Key reusable pieces:

- `cn()` for class merging (never raw `clsx` + `twMerge` separately).
- `formatMoney()`, `formatDate()`, `formatDateTime()`, `daysUntil()` for display.
- `toNumber()` for safe numeric conversion.
- `normalizeUrl()` for URL normalization.
- `encryptSecret()` / `decryptSecret()` for credential encryption.
- Shared types in `src/lib/client-types.ts` and `src/lib/action-state.ts`.
- Constants in `src/lib/constants.ts` — never hardcode enum labels or status lists.

### RULE 6 — DATABASE SAFETY

- Do not modify `src/lib/db/schema.ts` without understanding all downstream impacts.
- All child tables cascade-delete on client removal — understand this before adding relationships.
- Services use `onDelete: "restrict"` — they cannot be deleted while assigned to clients.
- The `settings` table is a singleton (id = 1) with upsert logic.
- UUIDs are generated by Postgres (`defaultRandom()`), never client-side.
- Numeric fields (`price`, `amount`) are stored as `numeric(12,2)` strings.

### RULE 7 — API COMPATIBILITY

- Only 3 API routes exist: `GET /api/export/backup`, `GET /api/export/clients`, `GET /api/invoices/[id]/pdf`.
- All other data flows use Server Actions, not API routes.
- API routes check `getSession()` manually and return 401 if unauthenticated.

### RULE 8 — SECURITY

- Never expose `SESSION_SECRET`, `CREDENTIAL_ENCRYPTION_KEY`, `SMTP_PASS`, or `DATABASE_URL`.
- Credential passwords are AES-256-GCM encrypted. The plaintext NEVER appears in page data — only via `revealCredential()` server action.
- Every credential reveal is audit-logged.
- Login is rate-limited (5 attempts per 15 min, 15 min block).
- Session cookie: `httpOnly`, `secure` in production, `sameSite: lax`, 7-day expiry.
- Passwords hashed with bcrypt cost 12.

### RULE 9 — DEPENDENCY CONTROL

Do not install new packages without checking existing dependencies:

| Need                 | Already available                           |
| -------------------- | ------------------------------------------- |
| Class merging        | `clsx` + `tailwind-merge` → use `cn()`      |
| Validation           | `zod`                                       |
| Date formatting      | `date-fns` + custom `formatDate()` utils     |
| Icons                | `lucide-react`                              |
| Toast notifications  | `sonner`                                    |
| PDF generation       | `pdf-lib` + `@pdf-lib/fontkit`              |
| Email sending        | `nodemailer`                                |
| JWT                  | `jose`                                      |
| Password hashing     | `bcryptjs`                                  |
| Command palette      | `cmdk`                                      |
| DB ORM               | `drizzle-orm` + `drizzle-kit`               |
| DB driver            | `@neondatabase/serverless`                  |

### RULE 10 — VERIFY EVERY CHANGE

After modifications:
- Run `pnpm lint` (ESLint).
- Run `pnpm build` to check for TypeScript/build errors.
- Manually verify affected functionality.
- Check that audit logging still fires correctly.
- Do not claim tests passed unless actually executed.

---

## D. Safe Modification Workflow

Every AI agent must follow this workflow:

1. Understand the requested requirement.
2. Read `AGENTS.md` and relevant docs.
3. Investigate the existing implementation.
4. Identify the exact files that need modification.
5. Understand dependencies and potential side effects.
6. Create a minimal implementation plan.
7. Modify only necessary files.
8. Preserve existing functionality.
9. Run `pnpm lint` and `pnpm build`.
10. Update relevant documentation if architecture, schema, APIs, or config changed.
11. Report all changes and verification results.

---

## E. Documentation Maintenance Rule

Whenever a task changes project architecture, folder structure, database schema, APIs, authentication, business logic, dependencies, environment configuration, or development workflows, **update the corresponding documentation**.

Keep documentation synchronized with the actual implementation.

Do not create unnecessary documentation for trivial changes.

---

## F. Agent Decision Rule

If requirements are unclear, existing behavior is ambiguous, or a change could cause significant side effects, **investigate further and ask for clarification** before making risky modifications.

Never guess critical business logic.

---

## Quick Reference — File Map

```
src/
├── proxy.ts                   # Middleware: auth guard for all routes
├── actions/                   # Server Actions (all mutations)
│   ├── audit.ts               #   Delete/clear audit logs
│   ├── auth.ts                #   Login, logout, setup (create admin)
│   ├── clients.ts             #   CRUD clients + services assignment
│   ├── contacts.ts            #   Add/delete contacts
│   ├── credentials.ts         #   CRUD + reveal/generate credentials
│   ├── invoices.ts            #   CRUD invoices, email, mark paid/sent
│   ├── links.ts               #   CRUD project links
│   ├── notes.ts               #   Add/delete client notes
│   ├── services.ts            #   CRUD service catalog
│   └── settings.ts            #   Update settings, email config, password
├── app/
│   ├── layout.tsx             # Root layout (fonts, theme, toaster)
│   ├── page.tsx               # Root redirect
│   ├── globals.css            # Tailwind v4 + custom CSS variables
│   ├── login/page.tsx         # Login page
│   ├── setup/page.tsx         # First-run admin setup
│   ├── (app)/                 # Authenticated route group
│   │   ├── layout.tsx         #   App shell (sidebar, command palette)
│   │   ├── dashboard/page.tsx #   Dashboard
│   │   ├── clients/page.tsx   #   Client list (search, filter, CSV)
│   │   ├── clients/[id]/page.tsx # Client detail (tabs)
│   │   ├── services/page.tsx  #   Service catalog manager
│   │   ├── settings/page.tsx  #   Settings page
│   │   └── audit/page.tsx     #   Activity log
│   └── api/                   # API Routes (GET only, for downloads)
│       ├── export/backup/     #   Full JSON backup
│       ├── export/clients/    #   CSV client export
│       └── invoices/[id]/pdf/ #   Invoice PDF download/view
├── components/                # UI Components
│   ├── app-shell.tsx          #   Sidebar + main layout wrapper
│   ├── app-toaster.tsx        #   Sonner toast provider
│   ├── command-palette.tsx    #   ⌘K command palette (cmdk)
│   ├── theme-provider.tsx     #   Dark/light theme context
│   ├── auth/                  #   Login/setup forms
│   ├── clients/               #   Client-related components
│   ├── dashboard/             #   Revenue chart
│   ├── services/              #   Service catalog manager
│   ├── settings/              #   Settings forms
│   └── ui/                    #   Reusable primitives (Button, Card, etc.)
└── lib/                       # Shared libraries
    ├── db/index.ts            #   DB connection singleton
    ├── db/schema.ts           #   Drizzle schema + types
    ├── action-state.ts        #   ActionState type
    ├── audit.ts               #   logAudit() helper
    ├── auth.ts                #   requireSession(), getCurrentUser()
    ├── client-types.ts        #   Frontend view types
    ├── constants.ts           #   Enum labels, nav items, currencies
    ├── crypto.ts              #   AES-256-GCM encrypt/decrypt
    ├── email-template.ts      #   HTML email rendering
    ├── invoice-payments.ts    #   Payment calculation helpers
    ├── invoice-pdf.ts         #   PDF generation (pdf-lib)
    ├── jwt.ts                 #   JWT sign/verify (jose)
    ├── mailer.ts              #   SMTP config + nodemailer transport
    ├── pdf-download.ts        #   Client-side PDF download (File System Access API)
    ├── queries.ts             #   All read-only DB queries
    ├── rate-limit.ts          #   In-memory login rate limiter
    ├── session.ts             #   Cookie session management
    ├── settings.ts            #   Workspace settings (cached)
    └── utils.ts               #   cn(), formatMoney(), date helpers
```

## Bug Fixing and Quality Assurance Rules

Whenever fixing bugs or addressing testing findings:

1. Read the existing project documentation and relevant testing reports.
2. Verify that the reported issue exists before modifying code.
3. Identify and fix the actual root cause.
4. Make the smallest safe modification.
5. Preserve existing application functionality and business logic.
6. Add regression tests for important fixes.
7. Run relevant tests after every meaningful modification.
8. Update the bug tracker and relevant documentation.
9. Never mark an issue as resolved without verification evidence.
10. Never hide, disable, or bypass failing tests to report success.
11. Protect existing user changes and production data.
12. Request approval before destructive operations or major architectural changes.

All bug fixes must be followed by appropriate regression testing.