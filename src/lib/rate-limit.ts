import "server-only";

type Entry = {
  count: number;
  firstAttemptAt: number;
  blockedUntil: number | null;
};

const attempts = new Map<string, Entry>();

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const BLOCK_MS = 15 * 60 * 1000;

function pruneExpired(now: number): void {
  if (attempts.size <= 100) return;
  for (const [k, entry] of attempts) {
    const expiredBlock = entry.blockedUntil !== null && entry.blockedUntil <= now;
    const expiredWindow = entry.blockedUntil === null && now - entry.firstAttemptAt > WINDOW_MS;
    if (expiredBlock || expiredWindow) attempts.delete(k);
  }
}

export function checkRateLimit(key: string): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const now = Date.now();
  const entry = attempts.get(key);

  if (!entry) return { allowed: true, retryAfterSeconds: 0 };

  if (entry.blockedUntil && entry.blockedUntil > now) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((entry.blockedUntil - now) / 1000),
    };
  }

  if (entry.blockedUntil && entry.blockedUntil <= now) {
    attempts.delete(key);
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (now - entry.firstAttemptAt > WINDOW_MS) {
    attempts.delete(key);
    return { allowed: true, retryAfterSeconds: 0 };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordFailedAttempt(key: string): void {
  const now = Date.now();
  pruneExpired(now);
  const entry = attempts.get(key);

  if (!entry || now - entry.firstAttemptAt > WINDOW_MS) {
    attempts.set(key, { count: 1, firstAttemptAt: now, blockedUntil: null });
    return;
  }

  entry.count += 1;
  if (entry.count >= MAX_ATTEMPTS) {
    entry.blockedUntil = now + BLOCK_MS;
  }
}

export function clearRateLimit(key: string): void {
  attempts.delete(key);
}
