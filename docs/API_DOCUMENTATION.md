# API & Server Actions Documentation — ClientDesk

## Overview

ClientDesk uses **two data mutation patterns**:
1. **Server Actions** (`"use server"`) — for all create/update/delete operations, invoked via `useActionState()` from client components.
2. **API Routes** (`GET` only) — for file downloads (PDF, CSV, JSON backup).

There are **no REST API endpoints** for CRUD. All mutations flow through server actions.

---

## Server Actions

Every server action follows this pattern:
1. `requireSession()` — verify authentication
2. Zod validation — parse and validate `FormData`
3. Database operation — via `getDb()` (Drizzle ORM)
4. `logAudit()` — record the action
5. `revalidatePath()` — invalidate affected page caches
6. Return `ActionState` — `{ ok?, error?, message?, id?, fieldErrors? }`

### Authentication (`src/actions/auth.ts`)

| Function        | Purpose                        | Input                     | Validation |
| --------------- | ------------------------------ | ------------------------- | ---------- |
| `createAdmin()` | First-run account creation      | name, email, password, confirm | Zod: min lengths, email format, password match |
| `login()`       | Sign in                         | email, password            | Rate-limited (5 attempts/15min), bcrypt compare |
| `logout()`      | Sign out                        | None                       | Deletes session cookie |

### Clients (`src/actions/clients.ts`)

| Function              | Purpose                           | Key behavior |
| --------------------- | --------------------------------- | ------------ |
| `createClient()`      | Add new client with services       | Inserts client + bulk-inserts `client_services` |
| `updateClient()`      | Update client details and services | Updates client, **deletes all** existing services, re-inserts |
| `updateClientStatus()`| Change only the status field       | Direct update |
| `deleteClient()`      | Remove client and all child data   | Cascade delete; redirects to `/clients` |

### Contacts (`src/actions/contacts.ts`)

| Function         | Purpose              | Key behavior |
| ---------------- | -------------------- | ------------ |
| `addContact()`   | Add contact person    | If `isPrimary`, clears other primaries first |
| `deleteContact()`| Remove a contact      | Direct delete |

### Credentials (`src/actions/credentials.ts`)

| Function                  | Purpose                   | Key behavior |
| ------------------------- | ------------------------- | ------------ |
| `addCredential()`         | Store new platform login   | Encrypts password with AES-256-GCM |
| `updateCredential()`      | Update credential details  | Re-encrypts password if changed; updates `lastRotatedAt` |
| `deleteCredential()`      | Remove a credential        | Direct delete |
| `revealCredential()`      | Decrypt and return password | Returns `{ password }` or `{ error }`; audit-logged |
| `generatePasswordValue()` | Generate a strong password  | Returns 20-char password string |

### Invoices (`src/actions/invoices.ts`)

| Function              | Purpose                        | Key behavior |
| --------------------- | ------------------------------ | ------------ |
| `addInvoice()`        | Create invoice or quotation     | Generates PDF (best-effort), stores base64 in DB |
| `updateInvoice()`     | Update invoice details          | Regenerates PDF |
| `markInvoicePaid()`   | Set status to "paid"            | Sets `paidOn` date, clears cached PDF |
| `sendInvoiceEmail()`  | Email invoice with PDF attachment | Regenerates PDF, sends via SMTP, records `sentAt`/`sentTo` |
| `markInvoiceSent()`   | Mark as sent without emailing   | Updates `sentAt`/`sentTo` |
| `deleteInvoice()`     | Remove an invoice               | Direct delete |

### Links (`src/actions/links.ts`)

| Function       | Purpose                | Key behavior |
| -------------- | ---------------------- | ------------ |
| `addLink()`    | Add project link        | Normalizes URL with `normalizeUrl()` |
| `updateLink()` | Update link details     | Normalizes URL |
| `deleteLink()` | Remove a project link   | Direct delete |

### Notes (`src/actions/notes.ts`)

| Function      | Purpose            | Key behavior |
| ------------- | ------------------ | ------------ |
| `addNote()`   | Add timeline entry  | Defaults `occurredAt` to now if not provided |
| `deleteNote()`| Remove a note       | Direct delete |

### Services (`src/actions/services.ts`)

| Function          | Purpose                | Key behavior |
| ----------------- | ---------------------- | ------------ |
| `createService()` | Add to service catalog  | Catches unique constraint violation on name |
| `updateService()` | Update service details  | Catches unique constraint violation |
| `deleteService()` | Remove from catalog     | Blocked if service is assigned to any client |

### Settings (`src/actions/settings.ts`)

| Function               | Purpose                    | Key behavior |
| ---------------------- | -------------------------- | ------------ |
| `updateSettings()`     | Update workspace settings   | Upsert on `settings.id = 1` |
| `updateEmailSettings()`| Update SMTP configuration   | Encrypts SMTP password; clears if host+user both empty |
| `sendTestEmail()`      | Send a test email           | Uses resolved SMTP config |
| `changePassword()`     | Change admin password        | Verifies current password first |

### Audit (`src/actions/audit.ts`)

| Function           | Purpose              | Key behavior |
| ------------------ | -------------------- | ------------ |
| `deleteAuditLog()` | Delete single entry   | Direct delete |
| `clearAuditLogs()` | Delete all audit logs  | Truncates table |

---

## API Routes

All API routes are `GET`-only and return file downloads. Each checks `getSession()` and returns 401 if unauthenticated.

### `GET /api/export/backup`

**Purpose**: Full JSON backup of all database tables.

**Response**: JSON file download (`clientdesk-backup-YYYY-MM-DD.json`)

**Contents**: All tables (clients, contacts, services, client_services, project_links, credentials, invoices, notes, settings, audit_logs). Credential passwords remain encrypted in the export.

### `GET /api/export/clients`

**Purpose**: CSV export of the client list.

**Response**: CSV file download with BOM (`clients-YYYY-MM-DD.csv`)

**Columns**: Name, Phone, Email, Location, Status, Tags, Services, Total Project Value, Paid, Outstanding, Created.

### `GET /api/invoices/[id]/pdf`

**Purpose**: Generate and serve invoice PDF.

**Query params**: `?download=1` forces `Content-Disposition: attachment`.

**Behavior**: Always regenerates the PDF from current data. Stores the base64 result back in the database. Returns the PDF as `application/pdf`.

---

## Action State Contract

All server actions return `ActionState`:

```typescript
type ActionState =
  | {
      ok?: boolean;        // true on success
      error?: string;      // global error message
      message?: string;    // success message (shown as toast)
      id?: string;         // ID of created/updated entity
      fieldErrors?: Record<string, string[] | undefined>;  // per-field validation errors
    }
  | undefined;             // initial state (before first submission)
```

Client components use `useActionState()` to bind actions to forms and read the return state.
