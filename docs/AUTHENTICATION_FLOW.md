# Authentication & Security — ClientDesk

## Authentication Model

ClientDesk uses a **single-admin** authentication model. Only one user account exists, created during the initial setup process.

## Session Management

| Property          | Value                                      |
| ----------------- | ------------------------------------------ |
| Cookie name       | `cm_session`                               |
| Cookie flags      | `httpOnly`, `sameSite: lax`, `path: /`     |
| Secure flag       | `true` in production, `false` in dev       |
| Expiry            | 7 days                                     |
| Algorithm         | HS256 (HMAC-SHA256)                        |
| Token library     | `jose`                                     |
| Signing key       | `SESSION_SECRET` env var (TextEncoder)     |

### Session Payload

```typescript
type SessionPayload = {
  userId: string;
  email: string;
  name: string;
};
```

### Session Lifecycle

1. **Create**: `createSession()` signs a JWT with `signSession()`, sets an `httpOnly` cookie.
2. **Verify**: `getSession()` reads the cookie, calls `verifySessionToken()`. Returns `null` on failure.
3. **Delete**: `deleteSession()` removes the cookie.

## Route Protection

### Middleware (`src/proxy.ts`)

All requests (except static assets) are intercepted by the middleware:

- **Public routes**: `/login`, `/setup` — accessible without a session.
- **Unauthenticated → non-public**: Redirect to `/login?next=<pathname>`.
- **Authenticated → public route**: Redirect to `/dashboard` (if `DATABASE_URL` is set).

The middleware matcher excludes: `_next/static`, `_next/image`, `favicon.ico`, and common asset extensions.

### Server-Side Auth

- **`requireSession()`** (cached): Used in layouts and pages. Redirects to `/login` if no valid session.
- **`getCurrentUser()`** (cached): Fetches the full user record after `requireSession()`.
- **Server Actions**: Every mutation calls `requireSession()` at the top.
- **API Routes**: Check `getSession()` manually and return `401 Unauthorized`.

## Password Security

| Property        | Value                       |
| --------------- | --------------------------- |
| Hash algorithm  | bcrypt                      |
| Cost factor     | 12                          |
| Library         | `bcryptjs`                  |
| Min length      | 8 characters                |
| Max length      | 200 characters              |

## Rate Limiting

Login attempts are rate-limited using an **in-memory `Map`**:

| Property           | Value                        |
| ------------------ | ---------------------------- |
| Window             | 15 minutes                   |
| Max attempts       | 5 per email per window       |
| Block duration     | 15 minutes                   |
| Storage            | Server-side `Map` (resets on restart) |
| Key                | Email address                |

Behavior:
1. `checkRateLimit(email)` → returns `{ allowed, retryAfterSeconds }`.
2. On failed login: `recordFailedAttempt(email)` increments the counter.
3. On successful login: `clearRateLimit(email)` removes the entry.
4. After block expires: Entry is auto-cleared on next check.

## Credential Encryption

Client platform passwords are encrypted at rest using AES-256-GCM.

| Property           | Value                             |
| ------------------ | --------------------------------- |
| Algorithm          | `aes-256-gcm`                     |
| Key                | `CREDENTIAL_ENCRYPTION_KEY` env var (32-byte base64) |
| IV                 | 12 random bytes per encryption    |
| Auth tag           | 16 bytes (GCM default)            |
| Storage            | 3 columns: `password_cipher`, `password_iv`, `password_tag` |

### Credential Flow

1. **Encrypt**: `encryptSecret(plainText)` → `{ cipher, iv, tag }` (all base64).
2. **Store**: Three separate columns in `credentials` table.
3. **Reveal**: `revealCredential(id)` → decrypts and returns plaintext; audit-logged.
4. **Page data**: Credential passwords are NEVER included in server-rendered page data. Only fetched on explicit reveal via server action.

### SMTP Password

The same encryption is used for the SMTP password stored in the `settings` table (`smtp_pass_cipher`, `smtp_pass_iv`, `smtp_pass_tag`).

## Audit Logging

Every security-relevant action is audit-logged:

| Action    | When logged                                |
| --------- | ------------------------------------------ |
| `create`  | New entity created                          |
| `update`  | Entity modified                             |
| `delete`  | Entity removed                              |
| `reveal`  | Credential password decrypted/viewed        |
| `login`   | Sign in or sign out                         |
| `export`  | Data exported (backup, CSV)                 |
| `send`    | Email sent (invoice, test)                  |

Audit writes are **best-effort** — a failed audit insertion never breaks the user's action (caught and logged to console).

## Environment Variables

| Variable                     | Required | Purpose                                    |
| ---------------------------- | -------- | ------------------------------------------ |
| `DATABASE_URL`               | Yes      | Neon Postgres connection string             |
| `SESSION_SECRET`             | Yes      | JWT signing key (random base64)             |
| `CREDENTIAL_ENCRYPTION_KEY`  | Yes      | AES-256-GCM key for credential encryption   |
| `SMTP_HOST`                  | No       | SMTP server (overridden by Settings page)   |
| `SMTP_PORT`                  | No       | SMTP port (default: 587)                    |
| `SMTP_USER`                  | No       | SMTP username                               |
| `SMTP_PASS`                  | No       | SMTP password                               |
| `SMTP_FROM`                  | No       | Sender email address                        |

> **CRITICAL**: `CREDENTIAL_ENCRYPTION_KEY` must never change. If lost, all stored credential passwords become permanently unrecoverable.
