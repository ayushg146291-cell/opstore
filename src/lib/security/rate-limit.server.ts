import { neon } from "@neondatabase/serverless";
import { getRequestIP, getRequestHeader } from "@tanstack/react-start/server";

let _ensured = false;

function sql() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not configured");
  return neon(url);
}

async function ensureRateTable() {
  if (_ensured) return;
  const s = sql();
  await s`CREATE TABLE IF NOT EXISTS rate_limits (
    key text PRIMARY KEY,
    window_start timestamptz NOT NULL,
    count integer NOT NULL,
    locked_until timestamptz
  )`;
  _ensured = true;
}

export interface RateLimitOpts {
  /** Max hits allowed per rolling window. */
  limit: number;
  /** Window length in seconds. */
  windowSec: number;
  /** Optional lockout when limit is exceeded. */
  lockoutSec?: number;
}

export interface RateLimitResult {
  ok: boolean;
  retryAfterSec?: number;
  remaining: number;
}

/**
 * Atomic counter + lockout. Rejects when the caller has exceeded the
 * quota for the current window; while `locked_until` is in the future
 * every call is rejected regardless of window state.
 */
export async function rateLimit(key: string, opts: RateLimitOpts): Promise<RateLimitResult> {
  await ensureRateTable();
  const s = sql();
  const now = new Date();
  const windowStart = new Date(now.getTime() - opts.windowSec * 1000);

  // Upsert atomically — if the row exists and window has moved on, reset it.
  const rows = (await s`
    INSERT INTO rate_limits (key, window_start, count, locked_until)
    VALUES (${key}, ${now.toISOString()}, 1, NULL)
    ON CONFLICT (key) DO UPDATE SET
      count = CASE
        WHEN rate_limits.locked_until IS NOT NULL AND rate_limits.locked_until > now() THEN rate_limits.count
        WHEN rate_limits.window_start < ${windowStart.toISOString()} THEN 1
        ELSE rate_limits.count + 1
      END,
      window_start = CASE
        WHEN rate_limits.window_start < ${windowStart.toISOString()} AND (rate_limits.locked_until IS NULL OR rate_limits.locked_until <= now())
          THEN ${now.toISOString()}
        ELSE rate_limits.window_start
      END
    RETURNING count, locked_until
  `) as unknown as Array<{ count: number; locked_until: string | null }>;

  const row = rows[0];
  const lockedUntilMs = row?.locked_until ? new Date(row.locked_until).getTime() : 0;
  if (lockedUntilMs > now.getTime()) {
    return { ok: false, retryAfterSec: Math.ceil((lockedUntilMs - now.getTime()) / 1000), remaining: 0 };
  }
  if (row.count > opts.limit) {
    if (opts.lockoutSec && opts.lockoutSec > 0) {
      const until = new Date(now.getTime() + opts.lockoutSec * 1000);
      await s`UPDATE rate_limits SET locked_until = ${until.toISOString()} WHERE key = ${key}`;
      return { ok: false, retryAfterSec: opts.lockoutSec, remaining: 0 };
    }
    const retry = Math.max(1, opts.windowSec);
    return { ok: false, retryAfterSec: retry, remaining: 0 };
  }
  return { ok: true, remaining: Math.max(0, opts.limit - row.count) };
}

/** Reset a key on successful auth so honest users aren't punished. */
export async function rateLimitReset(key: string) {
  try {
    await ensureRateTable();
    await sql()`DELETE FROM rate_limits WHERE key = ${key}`;
  } catch {
    /* best-effort */
  }
}

/** Best-effort client IP; falls back to "unknown" so we still bucket by header. */
export function currentIp(): string {
  try {
    return getRequestIP({ xForwardedFor: true }) ?? "unknown";
  } catch {
    return "unknown";
  }
}

/** Throws a friendly Error if rate-limited. */
export async function enforceRateLimit(key: string, opts: RateLimitOpts, label = "Too many requests") {
  const r = await rateLimit(key, opts);
  if (!r.ok) {
    const mins = Math.ceil((r.retryAfterSec ?? 60) / 60);
    throw new Error(`${label}. Please try again in ~${mins} minute${mins === 1 ? "" : "s"}.`);
  }
}

/** Combined per-email + per-IP throttle helper used by every auth endpoint. */
export async function throttleAuth(scope: string, email: string, opts: RateLimitOpts) {
  const e = email.toLowerCase().slice(0, 254);
  await enforceRateLimit(`${scope}:e:${e}`, opts, "Too many attempts");
  await enforceRateLimit(`${scope}:ip:${currentIp()}`, { ...opts, limit: Math.max(opts.limit * 3, 10) }, "Too many attempts");
}

// ---------- CSRF via Origin/Referer check ----------

/**
 * Server-function CSRF defense: reject state-changing calls whose Origin
 * (or Referer, as fallback) does not match the current request host.
 * TanStack server functions are same-origin RPC, so a legitimate call
 * always carries an Origin equal to the app host.
 */
export function requireSameOrigin() {
  const origin = getRequestHeader("origin") ?? "";
  const referer = getRequestHeader("referer") ?? "";
  const host = getRequestHeader("host") ?? "";
  if (!host) return; // impossible in real HTTP; skip in tests

  const candidate = origin || referer;
  if (!candidate) throw new Error("Request blocked: missing Origin");

  let src: URL;
  try {
    src = new URL(candidate);
  } catch {
    throw new Error("Request blocked: invalid Origin");
  }
  if (src.host.toLowerCase() !== host.toLowerCase()) {
    throw new Error("Request blocked: cross-origin");
  }
}
