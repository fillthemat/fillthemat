import { getRequestIp } from "@/lib/request";

/**
 * Fixed-window request limits for the public personal-agent endpoints, keyed
 * by client IP. State is per server instance, so this is a first line against
 * one client hammering an instance, not a global quota: the protections that
 * matter for abuse stay where they are (RLS for reads; Turnstile and the
 * database-counted booking quotas in `/api/bookings` for writes, which a
 * booking confirmation link always goes through).
 */
export type RateLimitPolicy = { name: string; limit: number; windowMs: number };

export const READ_LIMIT: RateLimitPolicy = { name: "read", limit: 60, windowMs: 60_000 };
export const BOOKING_LINK_LIMIT: RateLimitPolicy = {
  name: "booking-link",
  limit: 10,
  windowMs: 60_000,
};

export type RateLimitResult =
  | { ok: true; remaining: number; resetAt: number }
  | { ok: false; retryAfterSeconds: number; resetAt: number };

const MAX_KEYS = 10_000;

export function createRateLimiter(clock: () => number = Date.now) {
  const windows = new Map<string, { count: number; resetAt: number }>();

  function sweep(now: number) {
    for (const [key, entry] of windows) if (entry.resetAt <= now) windows.delete(key);
    // Still full of live windows: drop the oldest rather than grow without bound.
    while (windows.size >= MAX_KEYS) {
      const oldest = windows.keys().next().value;
      if (oldest === undefined) break;
      windows.delete(oldest);
    }
  }

  return function consume(policy: RateLimitPolicy, client: string): RateLimitResult {
    const now = clock();
    const key = `${policy.name}|${client}`;
    let entry = windows.get(key);
    if (!entry || entry.resetAt <= now) {
      if (windows.size >= MAX_KEYS) sweep(now);
      entry = { count: 0, resetAt: now + policy.windowMs };
      windows.set(key, entry);
    }
    if (entry.count >= policy.limit) {
      return {
        ok: false,
        retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
        resetAt: entry.resetAt,
      };
    }
    entry.count += 1;
    return { ok: true, remaining: policy.limit - entry.count, resetAt: entry.resetAt };
  };
}

const consume = createRateLimiter();

/** Clients without an IP share one bucket, so they cannot dodge the limit. */
export function rateLimitRequest(request: Request, policy: RateLimitPolicy): RateLimitResult {
  return consume(policy, getRequestIp(request.headers) ?? "unknown");
}

export function rateLimitedResponse(
  result: Extract<RateLimitResult, { ok: false }>,
  body: unknown = { error: "rate_limited" },
): Response {
  return Response.json(body, {
    status: 429,
    headers: { "Retry-After": String(result.retryAfterSeconds) },
  });
}
