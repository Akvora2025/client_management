# Database Test Report — ClientDesk

## Schema & Driver Inspection (`src/lib/db/schema.ts`, `src/lib/db/index.ts`)

- **Engine / ORM**: PostgreSQL (Neon) via `drizzle-orm` `0.45.4` + `@neondatabase/serverless` (`neon-http`).
- **Tables**: 11 tables (`users`, `settings`, `clients`, `contacts`, `services`, `client_services`, `project_links`, `credentials`, `invoices`, `client_notes`, `audit_logs`) and 6 `pgEnum` types.
- **Referential Integrity**:
  - Child tables (`contacts`, `client_services`, `project_links`, `credentials`, `invoices`, `client_notes`) use `onDelete: "cascade"` on `client_id`.
  - `client_services.service_id` uses `onDelete: "restrict"`, preventing deletion of services assigned to clients.
- **Indexes**:
  - `clients_name_idx`, `clients_status_idx`, `client_services_client_idx`, `client_services_expires_idx`, `project_links_client_idx`, `credentials_client_idx`, `invoices_client_idx`, `invoices_status_idx`, `client_notes_client_idx`, `audit_logs_created_idx`.
  - `contacts.client_id` has no explicit index (minor gap for large datasets).

## Database Reliability & Consistency Findings

1. **Non-Transactional Multi-Step Writes** (`src/actions/clients.ts`, `src/actions/contacts.ts`):
   - `updateClient()` deletes all `client_services` rows and then inserts the updated rows sequentially over stateless `neon-http` without a transaction.
   - `addContact()` resets `isPrimary = false` before inserting the new primary contact without a transaction.
2. **Unbounded `auditLogs` Table Growth & Cap on Backup**:
   - `GET /api/export/backup` caps `auditLogs` at `limit(1000)` and `listAuditLogs()` defaults to `limit(100)`, while `auditLogs` has no retention/archival policy.
3. **Live DB Mutation Tests**: **NOT TESTED / BLOCKED** — skipped per safety rules to avoid modifying or deleting real user data.
