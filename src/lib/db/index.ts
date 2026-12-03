import "server-only";

import { neon, type NeonConfig } from "@neondatabase/serverless";
import { drizzle, type NeonHttpDatabase } from "drizzle-orm/neon-http";

import * as schema from "./schema";

export type Database = NeonHttpDatabase<typeof schema>;

let instance: Database | null = null;

/**
 * Creates a resilient fetch function with:
 * - Per-attempt timeout (12s, matching Neon's default query timeout)
 * - Retry on transient network failures (TypeError: fetch failed)
 * - Fallback to original fetch if retries exhausted
 */
function createResilientFetch() {
  const maxAttempts = 2;
  const timeoutMs = 12000; // 12 seconds

  return function resilientFetch(
    input: RequestInfo,
    init?: RequestInit
  ): Promise<Response> {
    return (async (): Promise<Response> => {
      for (let i = 0; i <= maxAttempts; i++) {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

        try {
          const promise = fetch(input, { ...init, signal: controller.signal });
          const result = await promise;
          clearTimeout(timeoutId);

          // Success - return immediately
          return result;
        } catch (err) {
          clearTimeout(timeoutId);

          // Retry only on network-level fetch failures (TypeError: fetch failed)
          // and only if we haven't exceeded max attempts
          if (
            i < maxAttempts &&
            err instanceof TypeError &&
            err.message.includes("fetch failed")
          ) {
            // brief pause before retry
            await new Promise((r) => setTimeout(r, 200));
            continue;
          }

          // Re-throw the error if not a retryable fetch failure
          throw err;
        }
      }

      // Exhausted attempts: do one final attempt with the original fetch
      // (this path is rarely reached but satisfies the type narrowing)
      return fetch(input, init);
    })();
  };
}

// Configure neon with the resilient fetch function
// Types: provide minimal required properties; the rest use NeonConfig defaults
const neonConfig: NeonConfig = {
  fetchFunction: createResilientFetch(),
  // Keep poolQueryViaFetch explicit (deprecated but safe)
  poolQueryViaFetch: true,
} as NeonConfig;

function getDb(): Database {
  if (instance) return instance;

  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is not set. Add your Postgres connection string to .env.local.",
    );
  }

  instance = drizzle(neon(url, neonConfig), { schema });
  return instance;
}

export { schema };
export { getDb };