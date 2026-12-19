import { describe, expect, it } from "vitest";
import { clientIp, createDailyCap, createRateLimiter } from "./limits";

describe("createRateLimiter", () => {
  it("allows up to max requests per window, then blocks with a retry hint", () => {
    const limiter = createRateLimiter({ windowMs: 60_000, max: 2 });
    expect(limiter.check("ip", 0).allowed).toBe(true);
    expect(limiter.check("ip", 1_000).allowed).toBe(true);
    const blocked = limiter.check("ip", 2_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBe(58);
  });

  it("frees capacity as the window slides", () => {
    const limiter = createRateLimiter({ windowMs: 60_000, max: 1 });
    limiter.check("ip", 0);
    expect(limiter.check("ip", 59_999).allowed).toBe(false);
    expect(limiter.check("ip", 60_001).allowed).toBe(true);
  });

  it("tracks keys independently", () => {
    const limiter = createRateLimiter({ windowMs: 60_000, max: 1 });
    expect(limiter.check("a", 0).allowed).toBe(true);
    expect(limiter.check("b", 0).allowed).toBe(true);
    expect(limiter.check("a", 1).allowed).toBe(false);
  });

  it("does not count blocked attempts against the caller", () => {
    const limiter = createRateLimiter({ windowMs: 1_000, max: 1 });
    limiter.check("ip", 0);
    for (let t = 1; t < 900; t += 100) limiter.check("ip", t);
    expect(limiter.check("ip", 1_001).allowed).toBe(true);
  });
});

describe("createDailyCap", () => {
  const day1 = Date.UTC(2026, 11, 15, 12);
  const day2 = Date.UTC(2026, 11, 16, 1);

  it("blocks after the cap and resets on the next UTC day", () => {
    const cap = createDailyCap(() => 2);
    expect(cap.tryConsume(day1)).toBe(true);
    expect(cap.tryConsume(day1)).toBe(true);
    expect(cap.tryConsume(day1)).toBe(false);
    expect(cap.tryConsume(day2)).toBe(true);
  });

  it("a cap of 0 blocks everything", () => {
    expect(createDailyCap(() => 0).tryConsume(day1)).toBe(false);
  });
});

describe("clientIp", () => {
  it("uses the first x-forwarded-for entry, then x-real-ip, then unknown", () => {
    expect(
      clientIp(new Headers({ "x-forwarded-for": "1.1.1.1, 2.2.2.2" })),
    ).toBe("1.1.1.1");
    expect(clientIp(new Headers({ "x-real-ip": "3.3.3.3" }))).toBe("3.3.3.3");
    expect(clientIp(new Headers())).toBe("unknown");
  });
});
