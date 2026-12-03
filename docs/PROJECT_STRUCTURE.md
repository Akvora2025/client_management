# Project Structure — ClientDesk

## Root Directory

```
d:\client_management/
├── AGENTS.md                  # AI agent instructions (this project's primary guide)
├── README.md                  # Developer setup and overview
├── package.json               # Dependencies, scripts, pnpm 10.18
├── pnpm-lock.yaml             # Lockfile
├── pnpm-workspace.yaml        # pnpm workspace config
├── tsconfig.json              # TypeScript configuration
├── next.config.ts             # Next.js 16 configuration
├── eslint.config.mjs          # ESLint flat config
├── drizzle.config.ts          # Drizzle Kit configuration
├── next-env.d.ts              # Next.js type declarations
├── .env.example               # Environment variable template
├── .env.local                 # Actual environment variables (gitignored)
├── .gitignore                 # Git ignore rules
│
├── docs/                      # Project documentation
│   ├── PROJECT_OVERVIEW.md    # What the app does, who uses it
│   ├── ARCHITECTURE.md        # Architecture, data flow, diagrams
│   ├── DATABASE_SCHEMA.md     # Complete database schema reference
│   ├── PROJECT_STRUCTURE.md   # This file
│   ├── API_DOCUMENTATION.md   # Server actions and API routes
│   ├── AUTHENTICATION_FLOW.md # Auth, session, security details
│   ├── DEVELOPMENT_GUIDELINES.md # Coding conventions and patterns
│   └── RISKS_AND_FINDINGS.md  # Known issues and improvement areas
│
├── drizzle/                   # Generated SQL migrations
│   ├── 0000_noisy_otto_octavius.sql
│   ├── 0001_boring_mandroid.sql
│   ├── 0002_amusing_captain_stacy.sql
│   ├── 0003_romantic_zaran.sql
│   └── meta/                  # Migration metadata/snapshots
│
├── public/                    # Static assets
│   ├── fonts/                 # Noto Sans (Regular + Bold) for PDF
│   │   ├── NotoSans-Regular.ttf
│   │   └── NotoSans-Bold.ttf
│   ├── logo.png               # Company logo (used in PDF headers)
│   └── *.svg                  # Miscellaneous icons
│
├── scripts/                   # Utility scripts (currently empty)
│
└── src/                       # Application source code
    ├── proxy.ts               # Middleware: auth guard
    ├── actions/               # Server Actions (mutations)
    ├── app/                   # Next.js App Router pages
    ├── components/            # React components
    └── lib/                   # Shared libraries and utilities
```

## `src/actions/` — Server Actions

All database mutations are server actions. Each file corresponds to a domain entity.

| File               | Entities handled    | Key functions                                             |
| ------------------ | ------------------- | --------------------------------------------------------- |
| `auth.ts`          | Users, sessions     | `createAdmin()`, `login()`, `logout()`                    |
| `clients.ts`       | Clients, client_services | `createClient()`, `updateClient()`, `updateClientStatus()`, `deleteClient()` |
| `contacts.ts`      | Contacts            | `addContact()`, `deleteContact()`                         |
| `credentials.ts`   | Credentials         | `addCredential()`, `updateCredential()`, `deleteCredential()`, `revealCredential()`, `generatePasswordValue()` |
| `invoices.ts`      | Invoices            | `addInvoice()`, `updateInvoice()`, `markInvoicePaid()`, `sendInvoiceEmail()`, `markInvoiceSent()`, `deleteInvoice()` |
| `links.ts`         | Project links       | `addLink()`, `updateLink()`, `deleteLink()`               |
| `notes.ts`         | Client notes        | `addNote()`, `deleteNote()`                               |
| `services.ts`      | Services            | `createService()`, `updateService()`, `deleteService()`   |
| `settings.ts`      | Settings, users     | `updateSettings()`, `updateEmailSettings()`, `sendTestEmail()`, `changePassword()` |
| `audit.ts`         | Audit logs          | `deleteAuditLog()`, `clearAuditLogs()`                    |

**Pattern**: Every action calls `requireSession()` → validates with Zod → performs DB operation → `logAudit()` → `revalidatePath()` → returns `ActionState`.

## `src/app/` — Pages and Routing

```
src/app/
├── layout.tsx                 # Root layout: fonts, theme, toaster
├── page.tsx                   # Root page (redirects to /dashboard)
├── globals.css                # Tailwind v4 imports + CSS custom properties
├── favicon.ico
│
├── login/
│   └── page.tsx               # Login page (public)
│
├── setup/
│   └── page.tsx               # First-run admin setup (public)
│
├── (app)/                     # Route group: all authenticated pages
│   ├── layout.tsx             # App shell (sidebar, command palette)
│   ├── not-found.tsx          # 404 page
│   │
│   ├── dashboard/
│   │   └── page.tsx           # Dashboard (stats, charts, renewals)
│   │
│   ├── clients/
│   │   ├── page.tsx           # Client list (search, filter, table)
│   │   └── [id]/
│   │       └── page.tsx       # Client detail (tabbed view)
│   │
│   ├── services/
│   │   └── page.tsx           # Service catalog management
│   │
│   ├── settings/
│   │   └── page.tsx           # Settings (workspace, email, password)
│   │
│   └── audit/
│       └── page.tsx           # Audit / activity log
│
└── api/                       # API routes (GET-only downloads)
    ├── export/
    │   ├── backup/
    │   │   └── route.ts       # Full JSON backup download
    │   └── clients/
    │       └── route.ts       # CSV client list download
    └── invoices/
        └── [id]/
            └── pdf/
                └── route.ts   # Invoice PDF download/inline view
```

## `src/components/` — UI Components

```
src/components/
├── app-shell.tsx              # Sidebar + main content wrapper
├── app-toaster.tsx            # Sonner toast provider
├── command-palette.tsx        # ⌘K command palette (cmdk)
├── theme-provider.tsx         # Dark/light theme context
│
├── auth/                      # Authentication components
│   ├── auth-shell.tsx         # Centered auth page wrapper
│   ├── db-notice.tsx          # DATABASE_URL missing notice
│   ├── login-form.tsx         # Login form
│   └── setup-form.tsx         # First-run setup form
│
├── clients/                   # Client-related components
│   ├── client-form-dialog.tsx # Create/edit client modal
│   ├── client-header-actions.tsx # Client detail header buttons
│   ├── clients-filters.tsx    # Search + status/tag filter bar
│   ├── clients-table.tsx      # Client list table
│   ├── contacts-section.tsx   # Client contacts tab
│   ├── credentials-section.tsx # Client credentials tab
│   ├── download-invoice-button.tsx # PDF download button
│   ├── notes-section.tsx      # Client notes/timeline tab
│   ├── payments-section.tsx   # Client invoices tab
│   └── platforms-section.tsx  # Client project links tab
│
├── dashboard/
│   └── revenue-chart.tsx      # Six-month revenue bar chart
│
├── services/
│   └── services-manager.tsx   # Service catalog CRUD table
│
├── settings/
│   ├── email-settings-form.tsx # SMTP configuration form
│   ├── invoice-folder-settings.tsx # File System Access API folder picker
│   ├── password-form.tsx      # Change password form
│   └── settings-form.tsx      # Workspace settings form
│
└── ui/                        # Reusable UI primitives
    ├── avatar.tsx             # Initials avatar
    ├── back-button.tsx        # Navigation back button
    ├── badge.tsx              # Status badge with tone colors
    ├── button.tsx             # Button + buttonClass() variant helper
    ├── card.tsx               # Card, CardHeader, CardContent, etc.
    ├── confirm-dialog.tsx     # Confirmation modal
    ├── empty-state.tsx        # Empty state placeholder
    ├── input.tsx              # Text input
    ├── modal.tsx              # Modal dialog base
    ├── page-header.tsx        # Page title + description + actions
    ├── password-input.tsx     # Password input with visibility toggle
    ├── stat-card.tsx          # Dashboard stat card
    ├── table.tsx              # Data table primitives
    └── tabs.tsx               # Tab navigation
```

## `src/lib/` — Shared Libraries

| File                  | Purpose                                           | Used by                        |
| --------------------- | ------------------------------------------------- | ------------------------------ |
| `db/index.ts`         | Drizzle connection singleton with resilient fetch  | Everything that touches DB      |
| `db/schema.ts`        | Tables, enums, relations, inferred types           | DB queries and mutations        |
| `action-state.ts`     | `ActionState` type for server action returns        | All actions + form components   |
| `audit.ts`            | `logAudit()` — best-effort audit insertion          | All server actions              |
| `auth.ts`             | `requireSession()`, `getCurrentUser()`, `countUsers()` | Actions, layouts, pages     |
| `client-types.ts`     | View types for frontend components                  | Components, pages               |
| `constants.ts`        | Enum labels, navigation items, currencies           | Components, pages               |
| `crypto.ts`           | AES-256-GCM encrypt/decrypt, password generator     | Credential + settings actions   |
| `email-template.ts`   | HTML email template rendering                       | Invoice email sending           |
| `invoice-payments.ts` | `paidServiceMap()`, `collectedTotal()`, `outstandingTotal()` | Payment components    |
| `invoice-pdf.ts`      | Server-side PDF generation with pdf-lib             | Invoice actions + PDF API route |
| `jwt.ts`              | JWT sign/verify with jose (HS256)                   | Session management              |
| `mailer.ts`           | SMTP config resolution + nodemailer transport        | Invoice email, test email       |
| `pdf-download.ts`     | Client-side PDF download with File System Access API | Download invoice button        |
| `queries.ts`          | All read-only database queries                       | Pages                          |
| `rate-limit.ts`       | In-memory login attempt rate limiter                 | Login action                   |
| `session.ts`          | Cookie-based session create/get/delete               | Auth flows                     |
| `settings.ts`         | Workspace settings fetch/cache                       | Actions, pages, PDF, email     |
| `utils.ts`            | `cn()`, `formatMoney()`, `formatDate()`, date helpers | Everywhere                   |

## Where to Implement Changes

| Task type                    | Where to implement                              |
| ---------------------------- | ----------------------------------------------- |
| New database table           | `src/lib/db/schema.ts` → run `pnpm db:push`     |
| New mutation                 | `src/actions/<entity>.ts`                        |
| New query                    | `src/lib/queries.ts`                             |
| New page                     | `src/app/(app)/<route>/page.tsx`                 |
| New reusable component       | `src/components/ui/<name>.tsx`                   |
| New domain component         | `src/components/<domain>/<name>.tsx`             |
| New utility function         | `src/lib/utils.ts` (or new file if large)        |
| New type definition          | `src/lib/client-types.ts` or `src/lib/db/schema.ts` |
| New constant/enum label      | `src/lib/constants.ts`                           |
| New API download route       | `src/app/api/<path>/route.ts`                    |
| New environment variable     | `.env.example` + documentation                   |
| Style changes                | `src/app/globals.css` or component-level Tailwind |
