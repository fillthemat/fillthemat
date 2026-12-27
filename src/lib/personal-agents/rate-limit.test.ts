import { describe, expect, it } from "vitest";
import { createRateLimiter, rateLimitedResponse } from "./rate-limit";

const policy = { name: "test", limit: 3, windowMs: 60_000 };

describe("createRateLimiter", () => {
  it("allows the limit per client per window, then refuses until the window resets", () => {
    let now = 1_000;
    const consume = createRateLimiter(() => now);
    expect([1, 2, 3].map(() => consume(policy, "1.1.1.1").ok)).toEqual([true, true, true]);
    expect(consume(policy, "1.1.1.1")).toEqual({
      ok: false,
      retryAfterSeconds: 60,
      resetAt: 61_000,
    });
    expect(consume(policy, "2.2.2.2").ok).toBe(true);
    expect(consume({ ...policy, name: "other" }, "1.1.1.1").ok).toBe(true);
    now = 61_000;
    expect(consume(policy, "1.1.1.1")).toMatchObject({ ok: true, remaining: 2 });
  });

  it("forgets the oldest client once 10,000 are tracked, so memory stays bounded", () => {
    const consume = createRateLimiter(() => 0);
    for (let i = 0; i < 3; i++) consume(policy, "oldest");
    expect(consume(policy, "oldest").ok).toBe(false);
    for (let i = 0; i < 10_000; i++) consume(policy, `client-${i}`);
    expect(consume(policy, "client-9999")).toMatchObject({ ok: true, remaining: 1 });
    expect(consume(policy, "oldest")).toMatchObject({ ok: true, remaining: 2 });
  });
});

describe("rateLimitedResponse", () => {
  it("returns 429 with Retry-After and the shared rate_limited code", async () => {
    const response = rateLimitedResponse({ ok: false, retryAfterSeconds: 12, resetAt: 0 });
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("12");
    expect(await response.json()).toEqual({ error: "rate_limited" });
  });
});
