# Database Schema — ClientDesk

## Technology

| Item           | Value                               |
| -------------- | ----------------------------------- |
| Database       | PostgreSQL (Neon serverless)         |
| ORM            | Drizzle ORM (`drizzle-orm` v0.45+)  |
| Driver         | `@neondatabase/serverless` (HTTP)   |
| Schema file    | `src/lib/db/schema.ts`              |
| Connection     | `src/lib/db/index.ts` (singleton)   |
| Migration tool | `drizzle-kit` (generate + migrate)  |
| Migrations     | `drizzle/` directory (4 migrations) |

## Connection Architecture

The database uses Neon's stateless HTTP driver — each query is an independent HTTPS request. There is no persistent connection or connection pool. A resilient fetch wrapper retries transient network failures once with a 12-second timeout.

## Enums

| Enum Name          | Values                                           |
| ------------------ | ------------------------------------------------ |
| `client_status`    | `lead`, `active`, `paused`, `completed`, `archived` |
| `service_status`   | `active`, `completed`, `paused`                   |
| `link_type`        | `repository`, `deployment`, `live_url`, `domain`, `hosting`, `other` |
| `invoice_status`   | `paid`, `pending`, `overdue`                      |
| `invoice_kind`     | `invoice`, `quotation`                            |
| `note_type`        | `note`, `call`, `email`, `meeting`, `task`        |

## Entity Relationship Diagram

```mermaid
erDiagram
    users {
        uuid id PK
        text name
        text email UK
        text password_hash
        timestamptz created_at
    }

    settings {
        int id PK "singleton = 1"
        text app_name
        text company_name
        text company_email
        text company_website
        text logo_url
        text whatsapp_number
        text currency
        text smtp_host
        int smtp_port
        text smtp_user
        text smtp_pass_cipher
        text smtp_pass_iv
        text smtp_pass_tag
        text smtp_from
        timestamptz updated_at
    }

    clients {
        uuid id PK
        text name
        text phone
        text email
        text location
        text notes
        client_status status
        jsonb tags
        timestamptz created_at
        timestamptz updated_at
    }

    contacts {
        uuid id PK
        uuid client_id FK
        text name
        text role
        text phone
        text email
        boolean is_primary
        timestamptz created_at
    }

    services {
        uuid id PK
        text name UK
        text category
        numeric default_price
        boolean active
        timestamptz created_at
    }

    client_services {
        uuid id PK
        uuid client_id FK
        uuid service_id FK
        numeric price
        service_status status
        date started_on
        date expires_on
        timestamptz created_at
    }

    project_links {
        uuid id PK
        uuid client_id FK
        link_type type
        text platform
        text label
        text url
        text notes
        date expires_on
        timestamptz created_at
    }

    credentials {
        uuid id PK
        uuid client_id FK
        text platform
        text login_email
        text username
        text password_cipher
        text password_iv
        text password_tag
        text url
        text notes
        timestamptz last_rotated_at
        timestamptz created_at
        timestamptz updated_at
    }

    invoices {
        uuid id PK
        uuid client_id FK
        invoice_kind kind
        numeric amount
        numeric advance_paid
        text currency
        invoice_status status
        jsonb items
        text pdf_base64
        date due_date
        date paid_on
        text method
        text reference
        text notes
        timestamptz sent_at
        text sent_to
        timestamptz created_at
    }

    client_notes {
        uuid id PK
        uuid client_id FK
        note_type type
        text title
        text body
        timestamptz occurred_at
        timestamptz created_at
    }

    audit_logs {
        uuid id PK
        text actor_email
        text action
        text entity
        text entity_id
        text summary
        timestamptz created_at
    }

    clients ||--o{ contacts : "has many"
    clients ||--o{ client_services : "has many"
    clients ||--o{ project_links : "has many"
    clients ||--o{ credentials : "has many"
    clients ||--o{ invoices : "has many"
    clients ||--o{ client_notes : "has many"
    services ||--o{ client_services : "has many"
```

## Table Details

### `users`
Single admin account. Created via `/setup` page on first run.
- `email` has UNIQUE constraint.
- `password_hash` uses bcrypt with cost factor 12.

### `clients`
Core entity. All child tables cascade-delete when a client is removed.
- `tags` is JSONB storing `string[]`, default `'[]'::jsonb`.
- Indexes: `clients_name_idx` (name), `clients_status_idx` (status).

### `contacts`
Additional people per client. `is_primary` flags the main contact (only one per client, enforced at application level).
- Cascades on client delete.

### `services`
Global service catalog. Service names must be unique.
- Cannot be deleted while assigned to clients (`onDelete: restrict` on `client_services.service_id`).

### `client_services`
Join table between clients and services. Stores per-client pricing.
- `price` is `numeric(12,2)` stored and transmitted as a string.
- `expires_on` tracks service renewal dates.
- On client update, existing assignments are **deleted and re-inserted** (replace pattern).
- Indexes: `client_services_client_idx`, `client_services_expires_idx`.

### `project_links`
URLs for repos, deployments, live sites, domains, hosting.
- `expires_on` tracks domain/hosting renewal dates.
- Cascades on client delete.

### `credentials`
Encrypted platform login credentials.
- `password_cipher`, `password_iv`, `password_tag` store AES-256-GCM encrypted password components.
- `last_rotated_at` tracks password freshness (health check: 180-day threshold).
- Cascades on client delete.

### `invoices`
Payment records for services rendered.
- `kind`: `invoice` or `quotation` (quotations are essentially draft invoices).
- `items` is JSONB: `Array<{ serviceId: string | null; name: string; price: string }>`.
- `pdf_base64` stores the generated PDF as a base64 string (can be large).
- `advance_paid` tracks partial payments before the invoice is fully paid.
- `sent_at` / `sent_to` track email delivery.
- Indexes: `invoices_client_idx`, `invoices_status_idx`.

### `client_notes`
Activity timeline entries per client.
- `occurred_at` is the user-specified date of the event (defaults to now).

### `audit_logs`
Write-only audit trail (best-effort — failures never break user actions).
- `entity` and `entity_id` are loosely coupled text fields (not foreign keys).
- `action` values: `create`, `update`, `delete`, `reveal`, `login`, `export`, `send`.
- Index: `audit_logs_created_idx`.

### `settings`
Singleton configuration row (`id = 1`).
- SMTP password is encrypted using the same AES-256-GCM as credentials.
- Defaults are set at schema level (app name: "Akvora", currency: "INR").
- Uses `onConflictDoUpdate` / `onConflictDoNothing` for upsert behavior.

## Migration Strategy

Migrations are generated and stored in `drizzle/`:
- `pnpm db:generate` — generates SQL migration files from schema changes.
- `pnpm db:migrate` — applies generated migrations in order.
- `pnpm db:push` — pushes schema directly (skips migration files, used for development).
- `pnpm db:studio` — opens Drizzle Studio for visual database inspection.

There are currently 4 migrations (0000–0003) in `drizzle/`.

## Important Notes

1. **No transactions**: The Neon HTTP driver is stateless. Operations like `updateClient` (delete + re-insert services) are NOT wrapped in transactions. A failure mid-operation could leave orphaned or missing records.

2. **Numeric as string**: All monetary values (`price`, `amount`, `advance_paid`, `default_price`) are `numeric(12,2)` in Postgres but are handled as strings in TypeScript. Use `toNumber()` or `Number()` for arithmetic.

3. **UUIDs**: All primary keys use `uuid().primaryKey().defaultRandom()` — generated by Postgres, not client-side.

4. **JSONB fields**: `clients.tags` and `invoices.items` use JSONB with TypeScript type hints (`$type<>()`). These are not validated at the database level beyond being valid JSON.
