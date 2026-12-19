import { afterEach, describe, expect, it, vi } from "vitest";
import { buildLeadEmail, escapeHtml } from "./email/templates";
import { sendEmail } from "./email/resend";
import {
  createMemoryQuotaStore,
  createSupabaseQuotaStore,
  dayBucket,
  getQuotaStore,
  hashKey,
  hourBucket,
  secondsToNextHour,
} from "./quota";
import {
  MAX_DAILY_BUDGET_USD,
  dailyBudgetMicro,
  reserveLlmSpend,
  worstCaseCostMicro,
} from "./spend";
import { supabaseConfig } from "./supabase";

afterEach(() => vi.unstubAllEnvs());

describe("memory quota store", () => {
  it("allows up to the limit then refuses, per key and bucket", async () => {
    const s = createMemoryQuotaStore();
    expect(await s.consume("k", "b", 2)).toBe(true);
    expect(await s.consume("k", "b", 2)).toBe(true);
    expect(await s.consume("k", "b", 2)).toBe(false);
    expect(await s.consume("other", "b", 2)).toBe(true);
    expect(await s.consume("k", "next", 2)).toBe(true);
  });
  it("refuses an amount that alone exceeds the limit and leaves the counter untouched", async () => {
    const s = createMemoryQuotaStore();
    expect(await s.consume("k", "b", 10, 11)).toBe(false);
    expect(await s.consume("k", "b", 10, 10)).toBe(true);
  });
  it("does not partially consume when an amount does not fit", async () => {
    const s = createMemoryQuotaStore();
    expect(await s.consume("k", "b", 10, 7)).toBe(true);
    expect(await s.consume("k", "b", 10, 4)).toBe(false);
    expect(await s.consume("k", "b", 10, 3)).toBe(true);
  });
});

describe("supabase quota store", () => {
  it("calls the consume_quota RPC with the service key and returns its boolean", async () => {
    vi.stubEnv("SUPABASE_URL", "https://p.supabase.co/");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "svc");
    const f = vi.fn(async () => Response.json(true));
    expect(
      await createSupabaseQuotaStore(f as unknown as typeof fetch).consume(
        "k",
        "b",
        5,
        2,
      ),
    ).toBe(true);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://p.supabase.co/rest/v1/rpc/consume_quota");
    expect(JSON.parse(String(init.body))).toEqual({
      p_key: "k",
      p_bucket: "b",
      p_limit: 5,
      p_amount: 2,
    });
    expect((init.headers as Record<string, string>).apikey).toBe("svc");
  });
  it("throws on backend errors and malformed answers (callers fail closed)", async () => {
    vi.stubEnv("SUPABASE_URL", "https://p.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "svc");
    await expect(
      createSupabaseQuotaStore(
        (async () => new Response("x", { status: 500 })) as typeof fetch,
      ).consume("k", "b", 1),
    ).rejects.toThrow();
    await expect(
      createSupabaseQuotaStore((async () =>
        Response.json({ a: 1 })) as typeof fetch).consume("k", "b", 1),
    ).rejects.toThrow();
    await expect(
      createSupabaseQuotaStore((async () => {
        throw new Error("net");
      }) as typeof fetch).consume("k", "b", 1),
    ).rejects.toThrow();
  });
  it("getQuotaStore: none in production without Supabase; memory elsewhere", () => {
    vi.stubEnv("SUPABASE_URL", "");
    vi.stubEnv("NODE_ENV", "production");
    expect(getQuotaStore()).toBeNull();
    vi.stubEnv("NODE_ENV", "development");
    expect(getQuotaStore()).not.toBeNull();
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("SUPABASE_URL", "https://p.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "svc");
    expect(getQuotaStore()).not.toBeNull();
    expect(supabaseConfig()).not.toBeNull();
  });
});

describe("buckets and hashing", () => {
  it("builds UTC hour/day buckets and retry delay", () => {
    const t = Date.UTC(2026, 11, 17, 4, 59, 30);
    expect(hourBucket(t)).toBe("2026-12-17T04");
    expect(dayBucket(t)).toBe("2026-12-17");
    expect(secondsToNextHour(t)).toBe(30);
  });
  it("hashes deterministically without leaking the input", () => {
    expect(hashKey("1.2.3.4")).toBe(hashKey("1.2.3.4"));
    expect(hashKey("1.2.3.4")).not.toBe(hashKey("1.2.3.5"));
    expect(hashKey("1.2.3.4")).not.toContain("1.2.3.4");
  });
});

describe("daily LLM spend cap", () => {
  it("defaults to $5 and can be lowered but never raised above $5", () => {
    vi.stubEnv("LLM_DAILY_BUDGET_USD", "");
    expect(dailyBudgetMicro()).toBe(5_000_000);
    vi.stubEnv("LLM_DAILY_BUDGET_USD", "2.5");
    expect(dailyBudgetMicro()).toBe(2_500_000);
    vi.stubEnv("LLM_DAILY_BUDGET_USD", "500");
    expect(dailyBudgetMicro()).toBe(MAX_DAILY_BUDGET_USD * 1_000_000);
    for (const bad of ["abc", "-3", "0", "NaN"]) {
      vi.stubEnv("LLM_DAILY_BUDGET_USD", bad);
      expect(dailyBudgetMicro()).toBe(5_000_000);
    }
  });
  it("prices the worst case from official rates", () => {
    // gpt-6-luna: $0.10 in / $0.50 out per 1M. 10,000 B in + 2,500 out.
    expect(
      worstCaseCostMicro({
        modelId: "gpt-6-luna",
        inputBytes: 10_000,
        maxOutputTokens: 2_500,
        asOf: "2026-12-17",
      }),
    ).toBe(1_000 + 1_250);
  });
  it("falls back to the highest known rates for an unpriced model", () => {
    const cost = worstCaseCostMicro({
      modelId: "unknown-model",
      inputBytes: 10_000,
      maxOutputTokens: 2_500,
      asOf: "2026-12-17",
    });
    expect(cost).toBe(80_000 + 100_000);
  });
  it("stops reserving once the day's budget is gone, and resets next day", async () => {
    vi.stubEnv("LLM_DAILY_BUDGET_USD", "5");
    const s = createMemoryQuotaStore();
    const day1 = Date.UTC(2026, 11, 17, 12);
    const cost = 1_000_000; // $1 per call
    const results: boolean[] = [];
    for (let i = 0; i < 7; i++)
      results.push(await reserveLlmSpend(s, cost, day1));
    expect(results).toEqual([true, true, true, true, true, false, false]);
    expect(await reserveLlmSpend(s, cost, day1 + 86_400_000)).toBe(true);
  });
  it("total reserved never exceeds $5 even with uneven costs", async () => {
    const s = createMemoryQuotaStore();
    let total = 0;
    for (const c of [
      2_300_000, 1_900_000, 900_000, 700_000, 400_000, 150_000,
    ]) {
      if (await reserveLlmSpend(s, c, 0)) total += c;
    }
    expect(total).toBeLessThanOrEqual(5_000_000);
  });
});

describe("email", () => {
  const headline = {
    monthlyBaseline: "$1,000.00",
    monthlyOptimized: "$600.00",
    monthlySavings: "$400.00",
    annualSavings: "$4,800",
    savingsPct: "40.0%",
    providerPricedSavings: "$300.00",
    meterlineAssumedSavings: "$100.00",
    providerPricedPct: "30.0%",
  };
  it("includes estimate figures, labels them, and links unsubscribe", () => {
    const m = buildLeadEmail({
      intent: "report",
      headline,
      siteUrl: "https://x.test",
      unsubscribeUrl: "https://x.test/api/unsubscribe?token=t",
    });
    expect(m.text).toContain("$400.00");
    expect(m.text).toMatch(/estimate, not a quote/);
    expect(m.text).toContain("unsubscribe?token=t");
    expect(m.html).toContain("Unsubscribe");
  });
  it("gives no figures when nothing could be priced, and is honest about alerts", () => {
    const m = buildLeadEmail({
      intent: "price_alert",
      headline: null,
      siteUrl: "https://x.test",
      unsubscribeUrl: "u",
    });
    expect(m.text).not.toMatch(/\$\d/);
    expect(m.text).toMatch(/not automated price monitoring/);
  });
  it("escapes HTML", () => {
    expect(escapeHtml(`<script>"&'`)).toBe("&lt;script&gt;&quot;&amp;&#39;");
  });
  it("sendEmail posts to Resend with the key server-side; true only on acceptance", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_k");
    vi.stubEnv("EMAIL_FROM", "a@b.c");
    const mail = {
      to: "t@x.y",
      subject: "s",
      text: "t",
      html: "h",
      unsubscribeUrl: "https://u",
      idempotencyKey: "k1",
    };
    const ok = vi.fn(async () => Response.json({ id: "1" }));
    expect(await sendEmail(mail, ok as unknown as typeof fetch)).toBe(true);
    const [url, init] = ok.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect((init.headers as Record<string, string>)["Idempotency-Key"]).toBe(
      "k1",
    );
    expect(
      await sendEmail(
        mail,
        (async () => new Response("", { status: 403 })) as typeof fetch,
      ),
    ).toBe(false);
    expect(
      await sendEmail(mail, (async () => {
        throw new Error("x");
      }) as typeof fetch),
    ).toBe(false);
    vi.stubEnv("RESEND_API_KEY", "");
    expect(await sendEmail(mail, ok as unknown as typeof fetch)).toBe(false);
  });
});
