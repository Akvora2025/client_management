# Architecture — ClientDesk

## High-Level Architecture

ClientDesk is a **monolithic full-stack Next.js 16 application** using the App Router. There is no separate backend service — the Next.js server handles both rendering and data operations.

```mermaid
flowchart TD
    Browser["Browser (Client)"]
    NextServer["Next.js Server"]
    NeonDB["Neon Postgres"]
    SMTP["SMTP Server"]

    Browser -->|"HTTP requests"| NextServer
    NextServer -->|"Drizzle ORM (HTTP)"| NeonDB
    NextServer -->|"Nodemailer"| SMTP
    NextServer -->|"Server-rendered HTML + RSC payload"| Browser
```

## Application Layers

```mermaid
flowchart LR
    subgraph Client["Browser (Client-Side)"]
        Pages["Pages (Server Components)"]
        ClientComponents["Client Components\n('use client')"]
        FormActions["useActionState\n+ FormData"]
    end

    subgraph Server["Next.js Server"]
        Middleware["proxy.ts\n(Auth Guard)"]
        ServerActions["Server Actions\n(src/actions/)"]
        APIRoutes["API Routes\n(src/app/api/)"]
        Queries["Query Layer\n(src/lib/queries.ts)"]
        LibServices["Library Services\n(auth, crypto, mailer, pdf)"]
    end

    subgraph Data["Data Layer"]
        DrizzleORM["Drizzle ORM"]
        NeonHTTP["Neon HTTP Driver"]
        Postgres["PostgreSQL"]
    end

    FormActions -->|"FormData"| ServerActions
    Pages -->|"Direct call"| Queries
    ClientComponents -->|"fetch()"| APIRoutes
    Middleware -->|"Guards routes"| Pages
    ServerActions --> DrizzleORM
    Queries --> DrizzleORM
    APIRoutes --> DrizzleORM
    ServerActions --> LibServices
    DrizzleORM --> NeonHTTP
    NeonHTTP -->|"HTTPS"| Postgres
```

## Request Lifecycle

### Page Load (Server Component)

1. **Middleware** (`src/proxy.ts`): Intercepts all non-static requests. Verifies JWT session cookie. Redirects unauthenticated users to `/login`. Redirects authenticated users away from `/login` and `/setup`.

2. **Layout** (`src/app/(app)/layout.tsx`): Calls `requireSession()`, fetches user/settings/client-options in parallel, renders `AppShell`.

3. **Page** (e.g., `src/app/(app)/dashboard/page.tsx`): Calls query functions from `src/lib/queries.ts` to fetch data. Renders server-side HTML.

4. **Client components**: Hydrate with interactivity (forms, modals, theme toggle).

### Form Submission (Server Action)

1. User fills a form in a client component.
2. `useActionState()` submits `FormData` to a server action.
3. Server action:
   - Calls `requireSession()` to verify authentication.
   - Validates input with Zod.
   - Performs database operation via `getDb()`.
   - Calls `logAudit()`.
   - Calls `revalidatePath()` to bust affected caches.
   - Returns `ActionState` (`{ ok, error, message, fieldErrors }`).
4. Client component receives the result and shows toast/error.

### File Download (API Route)

1. Client-side `fetch()` calls `/api/invoices/[id]/pdf`, `/api/export/clients`, or `/api/export/backup`.
2. API route verifies `getSession()`.
3. Generates file (PDF/CSV/JSON) and returns as download.

## Module Dependencies

```mermaid
flowchart TD
    Actions["Server Actions\n(src/actions/*)"]
    Queries["queries.ts"]
    Auth["auth.ts"]
    Session["session.ts"]
    JWT["jwt.ts"]
    DB["db/index.ts"]
    Schema["db/schema.ts"]
    Audit["audit.ts"]
    Crypto["crypto.ts"]
    Mailer["mailer.ts"]
    Settings["settings.ts"]
    Utils["utils.ts"]
    Constants["constants.ts"]
    PDF["invoice-pdf.ts"]
    EmailTpl["email-template.ts"]
    RateLimit["rate-limit.ts"]

    Actions --> Auth
    Actions --> Audit
    Actions --> DB
    Actions --> Crypto
    Actions --> Mailer
    Actions --> Settings
    Actions --> Utils
    Actions --> PDF
    Actions --> EmailTpl

    Queries --> DB
    Queries --> Utils

    Auth --> Session
    Auth --> DB

    Session --> JWT

    Mailer --> Crypto
    Mailer --> Settings

    Settings --> DB

    Audit --> DB

    DB --> Schema
```

## Application Initialization

1. **First visit**: Middleware checks for session cookie → not found → redirects to `/login`.
2. **First run**: Login page detects no users exist → shows link to `/setup`.
3. **Setup page**: Creates admin account (bcrypt-hashed password), creates session, redirects to `/dashboard`.
4. **Subsequent visits**: Middleware verifies JWT → allows access to `(app)` routes.

## Authentication Flow

```mermaid
sequenceDiagram
    participant B as Browser
    participant M as Middleware (proxy.ts)
    participant P as Page/Action
    participant S as Session (jwt.ts)
    participant D as Database

    B->>M: Request any route
    M->>S: verifySessionToken(cookie)
    alt No valid session
        M->>B: Redirect to /login
    else Valid session
        M->>P: Allow request
    end

    Note over B,D: Login flow
    B->>P: POST login (Server Action)
    P->>P: checkRateLimit(email)
    P->>D: Find user by email
    P->>P: bcrypt.compare(password, hash)
    P->>S: signSession({userId, email, name})
    S->>B: Set cm_session cookie (httpOnly, 7d)
    P->>D: logAudit("login")
    P->>B: Redirect to /dashboard
```

## Data Flow — Credential Reveal

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as revealCredential()
    participant C as crypto.ts
    participant D as Database
    participant L as audit.ts

    B->>A: Request reveal (credential ID)
    A->>A: requireSession()
    A->>D: SELECT credential by ID
    A->>C: decryptSecret(cipher, iv, tag)
    C->>C: AES-256-GCM decrypt with CREDENTIAL_ENCRYPTION_KEY
    A->>L: logAudit("reveal", "credential")
    A->>B: Return { password: plaintext }
```

## Important Design Patterns

| Pattern                    | Implementation                                    |
| -------------------------- | ------------------------------------------------- |
| Server-side rendering      | All pages are server components by default          |
| Mutations via Server Actions | `"use server"` in `src/actions/*.ts`             |
| Input validation           | Zod schemas at the start of every action            |
| Auth guard                 | `requireSession()` in actions; middleware for routes |
| Audit trail                | `logAudit()` after every mutation                   |
| Cache invalidation         | `revalidatePath()` after mutations                  |
| DB singleton               | `getDb()` returns cached Drizzle instance           |
| Settings singleton         | `getSettings()` with React `cache()` per request    |
| Encrypted at rest          | AES-256-GCM for credential passwords and SMTP password |
| Form state management      | `useActionState()` hook with `ActionState` type     |
| Toast notifications        | `sonner` with `useEffect` watching action state     |
| Theme                      | CSS variables + `localStorage` + inline script for FOUC prevention |
