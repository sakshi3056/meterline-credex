/**
 * In-memory abuse protection for the LLM endpoint.
 *
 * Caveat (documented in ARCHITECTURE.md later): state lives in one server
 * instance, so on serverless it is per-instance, not global. It bounds a single
 * abuser and a single instance; the durable, global version moves to Supabase
 * in the abuse-protection phase.
 */

export interface RateLimitDecision {
  allowed: boolean;
  retryAfterSec: number;
}

export function createRateLimiter(options: { windowMs: number; max: number }) {
  const hits = new Map<string, number[]>();

  return {
    check(key: string, now: number = Date.now()): RateLimitDecision {
      const cutoff = now - options.windowMs;
      const recent = (hits.get(key) ?? []).filter((time) => time > cutoff);

      if (recent.length >= options.max) {
        const oldest = recent[0] ?? now;
        hits.set(key, recent);
        return {
          allowed: false,
          retryAfterSec: Math.max(
            1,
            Math.ceil((oldest + options.windowMs - now) / 1000),
          ),
        };
      }

      recent.push(now);
      hits.set(key, recent);

      // Opportunistic cleanup so the map cannot grow without bound.
      if (hits.size > 5_000) {
        for (const [storedKey, times] of hits) {
          if (times.every((time) => time <= cutoff)) hits.delete(storedKey);
        }
      }
      return { allowed: true, retryAfterSec: 0 };
    },
  };
}

function utcDayKey(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}

/** A hard cap on LLM calls per UTC day (a count cap bounds spend without prices). */
export function createDailyCap(max: () => number) {
  let day = "";
  let used = 0;

  return {
    tryConsume(now: number = Date.now()): boolean {
      const today = utcDayKey(now);
      if (today !== day) {
        day = today;
        used = 0;
      }
      if (used >= max()) return false;
      used += 1;
      return true;
    },
  };
}

export function clientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || headers.get("x-real-ip")?.trim() || "unknown";
}
