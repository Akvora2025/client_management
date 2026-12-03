# Load & Scalability Report — ClientDesk

## Test Scope & Safety Limits

Controlled load tests were executed strictly against the local production server (`http://127.0.0.1:3099`, `pnpm start -p 3099`) on safe read-only / redirect paths (`/login` and unauthenticated `/api/export/clients`). Stages of 250–500+ concurrent users and authenticated DB-write stress tests were **NOT TESTED** to avoid hitting the external Neon Postgres instance with unapproved load.

## Measured Load Test Results

| Endpoint                         | Concurrency | Total Req | Duration   | RPS      | Error Rate | Min (ms) | Avg (ms) | p50 (ms) | p95 (ms) | p99 (ms) | Max (ms) |
| -------------------------------- | ----------- | --------- | ---------- | -------- | ---------- | -------- | -------- | -------- | -------- | -------- | -------- |
| `GET /login` (SSR + Neon query)  | 10          | 100       | `1553.0ms` | `64.4`   | `0.00%`    | `76.97`  | `145.52` | `115.61` | `389.82` | `633.71` | `633.71` |
| `GET /login` (SSR + Neon query)  | 50          | 250       | `1817.2ms` | `137.6`  | `0.00%`    | `108.19` | `352.25` | `328.14` | `705.44` | `716.40` | `916.61` |
| `GET /login` (SSR + Neon query)  | 100         | 400       | `2617.3ms` | `152.8`  | `0.00%`    | `211.29` | `626.67` | `529.65` | `1060.0` | `1078.9` | `1641.2` |
| `GET /api/export/clients` (307)  | 50          | 200       | `147.9ms`  | `1352.3` | `0.00%`    | `6.42`   | `33.19`  | `33.72`  | `42.16`  | `42.31`  | `42.33`  |

## Scalability Analysis & Bottlenecks

1. **Middleware throughput**: Pure JWT verification + redirect in `src/proxy.ts` sustained **1,352.3 RPS** at 50 concurrent connections with **42.16 ms p95** and 0% errors.
2. **Database HTTP latency**: `/login` latency scales linearly with concurrency (`145ms` avg at c=10 → `627ms` avg / `1060ms` p95 at c=100) due to the per-request HTTPS round-trip to Neon Postgres (`countUsers()`).
3. **Stateless HTTP Driver (`neon-http`)**: Prevents connection-pool exhaustion in serverless environments, but lacks multi-statement SQL transactions (`updateClient`, `addContact`).
4. **In-Memory Rate Limiter**: `src/lib/rate-limit.ts` uses a process-local `Map`, which does not scale horizontally across multiple instances.
