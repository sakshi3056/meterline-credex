/**
 * Fixed-window quotas for rate limits and the daily LLM spend cap.
 * Durable (Supabase, atomic in SQL) when configured; in-memory only outside
 * production. In production without Supabase there is no store, and callers
 * must fail closed.
 */
import { createHash } from "node:crypto";
import { envValue } from "@/lib/env";
import { supabaseConfig, supabaseRequest } from "./supabase";

export interface QuotaStore {
  /** True and counted if used + amount <= limit; false (uncounted) otherwise. Throws if the backend fails. */
  consume(
    key: string,
    bucket: string,
    limit: number,
    amount?: number,
  ): Promise<boolean>;
}

export function createMemoryQuotaStore(): QuotaStore {
  const used = new Map<string, number>();
  return {
    async consume(key, bucket, limit, amount = 1) {
      if (amount < 0 || amount > limit) return false;
      const id = `${key}\u0000${bucket}`;
      const next = (used.get(id) ?? 0) + amount;
      if (next > limit) return false;
      used.set(id, next);
      if (used.size > 20_000) {
        for (const stored of used.keys()) {
          if (!stored.endsWith(`\u0000${bucket}`)) used.delete(stored);
        }
      }
      return true;
    },
  };
}

export function createSupabaseQuotaStore(fetchImpl?: typeof fetch): QuotaStore {
  return {
    async consume(key, bucket, limit, amount = 1) {
      const result = await supabaseRequest("rpc/consume_quota", {
        method: "POST",
        body: {
          p_key: key,
          p_bucket: bucket,
          p_limit: limit,
          p_amount: amount,
        },
        fetchImpl,
      });
      if (typeof result !== "boolean") throw new Error("Bad quota response");
      return result;
    },
  };
}

let memoryStore: QuotaStore | null = null;

export function getQuotaStore(): QuotaStore | null {
  if (supabaseConfig()) return createSupabaseQuotaStore();
  if (process.env.NODE_ENV === "production") return null;
  memoryStore ??= createMemoryQuotaStore();
  return memoryStore;
}

export function hourBucket(now: number): string {
  return new Date(now).toISOString().slice(0, 13);
}
export function dayBucket(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}
export function secondsToNextHour(now: number): number {
  return Math.max(1, Math.ceil((3_600_000 - (now % 3_600_000)) / 1000));
}

/** Hash so raw IPs and emails are never stored in counters. */
export function hashKey(value: string): string {
  const salt = envValue("RATE_LIMIT_SALT") ?? "meterline";
  return createHash("sha256")
    .update(`${salt}|${value}`)
    .digest("hex")
    .slice(0, 32);
}
