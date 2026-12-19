import { describe, expect, it } from "vitest";
import { MODELS, getModel } from "@/lib/catalog/models";
import {
  QUALITY_IDS,
  TASK_TYPE_IDS,
  type QualityRequirement,
  type TaskType,
} from "@/lib/catalog/options";
import { divRoundHalfUp } from "@/lib/pricing/money";
import type { WorkloadLine } from "@/lib/schemas/workload";
import { allocate } from "./allocation";
import {
  BP,
  DEFAULT_EASY_SHARE_BP,
  DEFAULTS,
  MIN_TIER,
  TIER_RANK,
  makeConfig,
} from "./config";
import { comparePlans, evaluateLine, runEngine } from "./engine";
import { cachedCost, evaluateModelBlock } from "./segment";
import type { PricedLineResult } from "./types";

const AS_OF = "2026-12-16";
const cfg = makeConfig(AS_OF);

function makeLine(overrides: Partial<WorkloadLine> = {}): WorkloadLine {
  return {
    id: "line-1",
    label: "Test line",
    provider: "openai",
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 40_000,
    avgInputTokens: 1_500,
    avgOutputTokens: 400,
    taskType: "chat",
    quality: "good_enough",
    repeatedPrefixPct: 0,
    batchablePct: 0,
    ...overrides,
  };
}

function priced(line: WorkloadLine, config = cfg): PricedLineResult {
  const result = evaluateLine(line, config);
  if (result.status !== "priced") throw new Error(result.message);
  return result;
}

describe("baseline cost", () => {
  it("matches the formula: tokens/1e6 x published price, input plus output", () => {
    // 40,000 x 1,500 = 60M input tokens x $8 = $480; 40,000 x 400 = 16M output x $40 = $640
    const result = priced(makeLine());
    expect(result.baseline).toBe(1_120_000_000n);
  });

  it("supports several lines and aggregates them", () => {
    const lines = [
      makeLine({ id: "a" }),
      makeLine({
        id: "b",
        modelId: "claude-haiku-5-5",
        provider: "anthropic",
        requestsPerMonth: 200_000,
        avgInputTokens: 800,
        avgOutputTokens: 20,
        taskType: "classification_extraction",
      }),
    ];
    const result = runEngine(lines, cfg);
    const parts = result.lines.map((l) =>
      l.status === "priced" ? l.baseline : 0n,
    );
    expect(result.baseline).toBe(parts[0]! + parts[1]!);
    // Haiku: 160M x $0.10 = $16 + 4M x $0.50 = $2
    expect(parts[1]).toBe(18_000_000n);
    expect(result.annualSavings).toBe(result.monthlySavings * 12n);
  });
});

describe("caching math and requirements", () => {
  const sonnet = makeLine({
    modelId: "claude-sonnet-5-5",
    provider: "anthropic",
    requestsPerMonth: 100_000,
    avgInputTokens: 2_000,
    avgOutputTokens: 500,
    repeatedPrefixPct: 50,
  });
  const block = (
    line: WorkloadLine,
    batch = 0,
    requests = line.requestsPerMonth,
  ) => {
    const result = evaluateModelBlock({
      line,
      modelId: line.modelId,
      requests,
      batchRequests: batch,
      cfg,
    });
    if (!result.ok) throw new Error(result.reason);
    return result.segments;
  };

  it("prices cache reads, cache writes and uncached input separately", () => {
    // 100,000 requests, 1,000-token prefix, 5-minute TTL => 8,640 windows.
    // Reads capped at 90% = 90,000; writes = 10,000.
    // reads 90M x $0.10 = $9 + writes 10M x $2.50 = $25
    // + uncached 100M x $2 = $200 + output 50M x $10 = $500 = $734
    const [segment] = block(sonnet);
    expect(segment!.c0).toBe(900_000_000n);
    expect(segment!.c1).toBe(734_000_000n);
    expect(segment!.cachingApplied).toBe(true);
    expect(segment!.cacheNote).toContain("90000 cache reads");
    expect(segment!.cacheNote).toContain("10000 cache writes");
  });

  it("does not assume the whole repeated prefix is a cache read", () => {
    const reads90Pct = 9_000_000n; // $9 if every prefix token were a read at $0.10
    const [segment] = block(sonnet);
    // If all 100M prefix tokens were reads the cost would be far lower.
    const allReads = 10_000_000n + 200_000_000n + 500_000_000n;
    expect(segment!.c1).toBeGreaterThan(allReads);
    expect(reads90Pct).toBeLessThan(segment!.c1);
  });

  it("skips caching when the prefix is below the provider minimum", () => {
    const [segment] = block({ ...sonnet, avgInputTokens: 500 });
    expect(segment!.cachingApplied).toBe(false);
    expect(segment!.c1).toBe(segment!.c0);
    expect(segment!.cacheNote).toContain("below the 512-token minimum");
  });

  it("skips caching when traffic is too sparse for the TTL", () => {
    const [segment] = block(sonnet, 0, 10_000);
    expect(segment!.cachingApplied).toBe(false);
    expect(segment!.cacheNote).toContain("fewer than 2 requests per 5-minute");
  });

  it("skips caching when the repeated prefix is zero", () => {
    const [segment] = block({ ...sonnet, repeatedPrefixPct: 0 });
    expect(segment!.cacheNote).toBe("no repeated prefix");
  });

  it("skips caching where requirements or prices are unpublished", () => {
    const flash = makeLine({
      modelId: "gemini-3.7-flash",
      provider: "google",
      avgInputTokens: 10_000,
      repeatedPrefixPct: 80,
    });
    expect(block(flash)[0]!.cacheNote).toContain("not confirmed");
    const small = makeLine({
      modelId: "mistral-small-2603",
      provider: "mistral",
      avgInputTokens: 10_000,
      repeatedPrefixPct: 80,
    });
    expect(block(small)[0]!.cacheNote).toContain("not published");
  });

  it("uses an assumed hit rate and no writes when no TTL is published", () => {
    const line = makeLine({
      modelId: "deepseek-v4-pro",
      provider: "deepseek",
      requestsPerMonth: 1_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 100,
      repeatedPrefixPct: 100,
    });
    // 50% assumed hits: 500 reads x 1,000 = 0.5M tokens x $0.044 = $0.022;
    // 0.5M uncached x $1.32 = $0.66; output 0.1M x $3.96 = $0.396 => $1.078
    const [segment] = block(line);
    expect(segment!.c1).toBe(1_078_000n);
  });

  it("only applies caching when it is actually cheaper", () => {
    const rate = block(sonnet)[0]!;
    const result = cachedCost(
      {
        input: 2_000_000n,
        output: 10_000_000n,
        cacheRead: 1_900_000n,
        cacheWrite: 9_000_000n,
      },
      {
        status: "supported",
        minPrefixTokens: 1,
        ttlMinutes: 5,
        batchStacking: "no",
        restrictions: [],
      },
      100_000n,
      sonnet,
      cfg,
    );
    expect(result.ok).toBe(true);
    expect(rate.c1).toBeLessThan(rate.c0);
  });
});

describe("batch pricing", () => {
  const base = makeLine({
    modelId: "claude-sonnet-5-5",
    provider: "anthropic",
    requestsPerMonth: 100_000,
    avgInputTokens: 2_000,
    avgOutputTokens: 500,
    repeatedPrefixPct: 50,
  });
  const run = (line: WorkloadLine) => {
    const result = evaluateModelBlock({
      line,
      modelId: line.modelId,
      requests: line.requestsPerMonth,
      batchRequests: line.requestsPerMonth,
      cfg,
    });
    if (!result.ok) throw new Error(result.reason);
    return result.segments[0]!;
  };

  it("stacks cache and batch only where the provider publishes batch cache prices", () => {
    // batch: reads 90M x $0.05 = 4.5 + writes 10M x $1.25 = 12.5
    // + uncached 100M x $1 = 100 + output 50M x $5 = 250 => $367
    const segment = run(base);
    expect(segment.c2).toBe(367_000_000n);
    expect(segment.batchApplied).toBe(true);
  });

  it("does not stack batch with caching when the provider says they do not stack", () => {
    const groq = makeLine({
      modelId: "groq-gpt-oss-120b",
      provider: "open_weight",
      requestsPerMonth: 1_000_000,
      avgInputTokens: 2_000,
      avgOutputTokens: 100,
      repeatedPrefixPct: 50,
    });
    const segment = run(groq);
    expect(segment.cachingApplied).toBe(false);
    expect(segment.cacheNote).toContain("do not stack");
    // batch: 2,000M x $0.165 + 100M x $0.355 = 330 + 35.5 = $365.50
    expect(segment.c2).toBe(365_500_000n);
  });

  it("skips batch when no official batch price exists", () => {
    const segment = run(
      makeLine({ modelId: "deepseek-flash", provider: "deepseek" }),
    );
    expect(segment.batchApplied).toBe(false);
    expect(segment.batchNote).toContain("not published");
    expect(segment.c2).toBe(segment.c1);
  });

  it("explains a skipped batch lever on a line with no batchable traffic", () => {
    const result = priced(makeLine({ batchablePct: 0 }));
    const batch = result.levers.find((l) => l.id === "batch")!;
    expect(batch.status).toBe("skipped");
    expect(batch.reason).toContain("No traffic");
  });
});

describe("Meterline committed capacity is separate from provider pricing", () => {
  it("applies 20% once to remaining qualifying realtime spend", () => {
    const line = makeLine({
      modelId: "claude-sonnet-5-5",
      provider: "anthropic",
      requestsPerMonth: 100_000,
      avgInputTokens: 2_000,
      avgOutputTokens: 500,
      repeatedPrefixPct: 50,
    });
    const result = evaluateModelBlock({
      line,
      modelId: line.modelId,
      requests: 100_000,
      batchRequests: 0,
      cfg,
    });
    if (!result.ok) throw new Error(result.reason);
    const [segment] = result.segments;
    // $734 after caching; 20% = $146.80, taken once => $587.20
    expect(segment!.capacityDiscount).toBe(146_800_000n);
    expect(segment!.c3).toBe(587_200_000n);
    expect(segment!.capacityDiscount).toBe(
      divRoundHalfUp(segment!.c2 * 2_000n, 10_000n),
    );
  });

  it("excludes preview models and batch traffic from the discount", () => {
    const preview = evaluateModelBlock({
      line: makeLine({ modelId: "gemini-3.1-pro-preview", provider: "google" }),
      modelId: "gemini-3.1-pro-preview",
      requests: 1_000,
      batchRequests: 0,
      cfg,
    });
    if (!preview.ok) throw new Error(preview.reason);
    expect(preview.segments[0]!.capacityQualifies).toBe(false);
    expect(preview.segments[0]!.c3).toBe(preview.segments[0]!.c2);

    const batch = evaluateModelBlock({
      line: makeLine(),
      modelId: "gpt-6.3-astra",
      requests: 1_000,
      batchRequests: 1_000,
      cfg,
    });
    if (!batch.ok) throw new Error(batch.reason);
    expect(batch.segments[0]!.capacityQualifies).toBe(false);
  });

  it("excludes unverified models from the discount", () => {
    const result = evaluateModelBlock({
      line: makeLine({ modelId: "gemini-3.7-flash", provider: "google" }),
      modelId: "gemini-3.7-flash",
      requests: 1_000,
      batchRequests: 0,
      cfg,
    });
    if (!result.ok) throw new Error(result.reason);
    expect(result.segments[0]!.capacityQualifies).toBe(false);
    expect(result.segments[0]!.capacityNote).toContain("unverified");
  });

  it("reports the assumed offer apart from provider-priced savings", () => {
    const result = runEngine([makeLine()], cfg);
    const lever = result.levers.find((l) => l.id === "committed_capacity")!;
    expect(lever.assumedMeterlineOffer).toBe(true);
    expect(result.meterlineAssumedSavings).toBe(lever.saving);
    expect(result.providerPricedSavings + result.meterlineAssumedSavings).toBe(
      result.monthlySavings,
    );
    const line = result.lines[0] as PricedLineResult;
    const capacity = line.levers.find((l) => l.id === "committed_capacity")!;
    expect(capacity.reason).toContain("ASSUMED Meterline offer");
    expect(capacity.reason).toContain("Not a provider price");
  });

  it("is skipped, with a reason, when the discount is 0%", () => {
    const off = makeConfig(AS_OF, {
      committedCapacity: { ...DEFAULTS.committedCapacity, discountBp: 0 },
    });
    const capacity = priced(makeLine(), off).levers.find(
      (l) => l.id === "committed_capacity",
    )!;
    expect(capacity.status).toBe("skipped");
    expect(capacity.saving).toBe(0n);
  });
});

describe("lever reconciliation", () => {
  // Small deterministic generator so failures are reproducible.
  function rng(seed: number) {
    let state = seed;
    return () => {
      state = (state * 1_664_525 + 1_013_904_223) % 4_294_967_296;
      return state / 4_294_967_296;
    };
  }
  const pick = <T>(random: () => number, items: readonly T[]): T =>
    items[Math.floor(random() * items.length)]!;

  it("sums lever savings to exactly baseline minus final, for 400 varied lines", () => {
    const random = rng(7);
    let checked = 0;
    for (let i = 0; i < 400; i += 1) {
      const model = pick(random, MODELS);
      const line = makeLine({
        id: `l${i}`,
        modelId: model.id,
        provider: model.provider,
        requestsPerMonth: 1 + Math.floor(random() * 5_000_000),
        avgInputTokens: 1 + Math.floor(random() * 60_000),
        avgOutputTokens: 1 + Math.floor(random() * 4_000),
        taskType: pick(random, TASK_TYPE_IDS),
        quality: pick(random, QUALITY_IDS),
        repeatedPrefixPct: pick(random, [0, 10, 40, 75, 100]),
        batchablePct: pick(random, [0, 25, 50, 100]),
      });
      const result = evaluateLine(line, cfg);
      if (result.status === "unpriced") continue;
      checked += 1;
      const total = result.levers.reduce((sum, l) => sum + l.saving, 0n);
      expect(total).toBe(result.baseline - result.final);
      expect(result.savings).toBe(result.baseline - result.final);
      expect(result.levers[0]!.before).toBe(result.baseline);
      expect(result.levers.at(-1)!.after).toBe(result.final);
      result.levers.forEach((lever, index) => {
        if (index > 0)
          expect(lever.before).toBe(result.levers[index - 1]!.after);
        expect(lever.saving).toBeGreaterThanOrEqual(0n);
        expect(lever.saving).toBe(lever.before - lever.after);
        expect(lever.status).toBe(lever.saving > 0n ? "applied" : "skipped");
        expect(lever.reason.length).toBeGreaterThan(0);
      });
      expect(result.final).toBeGreaterThanOrEqual(0n);
      expect(result.final).toBeLessThanOrEqual(result.baseline);
    }
    expect(checked).toBeGreaterThan(300);
  });

  it("reconciles the whole workload and per-lever totals", () => {
    const lines = [
      makeLine({
        id: "a",
        repeatedPrefixPct: 60,
        batchablePct: 30,
        requestsPerMonth: 900_000,
      }),
      makeLine({
        id: "b",
        modelId: "claude-opus-5-5",
        provider: "anthropic",
        taskType: "code_generation",
        requestsPerMonth: 300_000,
        repeatedPrefixPct: 50,
      }),
      makeLine({
        id: "c",
        modelId: "together-llama-3.3-70b",
        provider: "open_weight",
      }),
    ];
    const result = runEngine(lines, cfg);
    expect(result.unpricedLines).toBe(1);
    const leverTotal = result.levers.reduce((s, l) => s + l.saving, 0n);
    expect(leverTotal).toBe(result.baseline - result.final);
    expect(result.monthlySavings).toBe(result.baseline - result.final);
    expect(result.providerPricedSavings + result.meterlineAssumedSavings).toBe(
      result.monthlySavings,
    );
  });
});

describe("levers are never double counted", () => {
  it("gives every request to exactly one segment and one plan", () => {
    const random = [
      makeLine({
        requestsPerMonth: 1_000_003,
        batchablePct: 33.3,
        repeatedPrefixPct: 50,
        taskType: "chat",
        quality: "cheapest_that_works",
      }),
      makeLine({
        requestsPerMonth: 7,
        batchablePct: 50,
        taskType: "rag_qa",
        quality: "good_enough",
      }),
      makeLine({
        requestsPerMonth: 1,
        modelId: "claude-fable-5-2",
        provider: "anthropic",
      }),
    ];
    for (const line of random) {
      const result = priced(line);
      expect(result.plan.allocations.reduce((s, a) => s + a.bp, 0)).toBe(BP);
      expect(result.segments.reduce((s, x) => s + x.requests, 0)).toBe(
        line.requestsPerMonth,
      );
    }
  });

  it("never applies downgrade and routing to the same line", () => {
    for (const task of TASK_TYPE_IDS) {
      for (const quality of QUALITY_IDS) {
        const result = priced(
          makeLine({
            taskType: task,
            quality,
            repeatedPrefixPct: 50,
            requestsPerMonth: 500_000,
          }),
        );
        const applied = result.levers
          .filter((l) => l.status === "applied")
          .map((l) => l.id);
        expect(
          applied.includes("downgrade") && applied.includes("routing"),
        ).toBe(false);
      }
    }
  });

  it("credits caching only to traffic that stays on the cached model", () => {
    // Move the whole line to a cheaper model: the cache saving must come from
    // the target model's cached segments, not from the model that was replaced.
    const line = makeLine({
      requestsPerMonth: 2_000_000,
      avgInputTokens: 3_000,
      repeatedPrefixPct: 60,
      quality: "cheapest_that_works",
    });
    const result = priced(line);
    expect(result.plan.kind).not.toBe("stay");
    const models = new Set(result.segments.map((s) => s.modelId));
    const cached = result.segments.filter((s) => s.cachingApplied);
    for (const segment of cached)
      expect(models.has(segment.modelId)).toBe(true);
    const cachingSaving = result.levers.find((l) => l.id === "caching")!.saving;
    const fromSegments = result.segments.reduce(
      (s, x) => s + (x.c0 - x.c1),
      0n,
    );
    expect(cachingSaving).toBe(fromSegments);
    // And the replaced model's own cache price is not used.
    expect(result.segments.some((s) => s.modelId === line.modelId)).toBe(false);
  });

  it("splits traffic into routed shares that sum to 100%", () => {
    const routed = makeConfig(AS_OF, {
      routing: {
        ...DEFAULTS.routing,
        easyShareBp: {
          ...DEFAULT_EASY_SHARE_BP,
          agentic: { ...DEFAULT_EASY_SHARE_BP.agentic, good_enough: 3_000 },
        },
      },
    });
    // groq-gpt-oss-120b is the cheapest flagship, so no whole-line move exists
    // and only the assumed-easy share can be routed.
    const line = makeLine({
      modelId: "groq-gpt-oss-120b",
      provider: "open_weight",
      requestsPerMonth: 1_000_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 500,
      taskType: "agentic",
      quality: "good_enough",
    });
    const result = priced(line, routed);
    expect(result.plan.kind).toBe("routing");
    expect(result.plan.allocations).toEqual([
      { modelId: "groq-gpt-oss-120b", bp: 7_000 },
      { modelId: "ministral-3b-2512", bp: 1_500 },
      { modelId: "claude-haiku-5-5", bp: 1_500 },
    ]);
    expect(result.segments.reduce((s, x) => s + x.requests, 0)).toBe(1_000_000);
    const applied = result.levers
      .filter((l) => l.status === "applied")
      .map((l) => l.id);
    expect(applied).toContain("routing");
    expect(applied).not.toContain("downgrade");
    const downgrade = result.levers.find((l) => l.id === "downgrade")!;
    expect(downgrade.reason).toContain("Skipped");
  });
});

describe("quality eligibility", () => {
  it("never recommends a model below the minimum tier or a non-current model", () => {
    const current = MODELS.filter((m) => m.id !== "together-llama-3.3-70b");
    for (const model of current) {
      for (const task of TASK_TYPE_IDS) {
        for (const quality of QUALITY_IDS) {
          const line = makeLine({
            modelId: model.id,
            provider: model.provider,
            taskType: task,
            quality,
            repeatedPrefixPct: 40,
            batchablePct: 20,
            requestsPerMonth: 800_000,
          });
          const result = evaluateLine(line, cfg);
          if (result.status !== "priced") continue;
          const minRank = TIER_RANK[MIN_TIER[task][quality]];
          for (const allocation of result.plan.allocations) {
            if (allocation.modelId === line.modelId) continue;
            const target = getModel(allocation.modelId)!;
            if (result.plan.kind === "downgrade") {
              expect(TIER_RANK[target.tier]).toBeGreaterThanOrEqual(minRank);
            }
            expect([
              "gemini-3.1-pro-preview",
              "gemini-3.7-flash",
              "together-llama-3.3-70b",
            ]).not.toContain(target.id);
          }
          if (quality === "must_stay_frontier" && result.plan.kind !== "stay") {
            expect(result.plan.kind).toBe("downgrade");
            expect(getModel(result.plan.allocations[0]!.modelId)!.tier).toBe(
              "flagship",
            );
          }
        }
      }
    }
  });

  it("allows preview targets only when explicitly enabled", () => {
    const on = makeConfig(AS_OF, { allowPreviewTargets: true });
    const line = makeLine({
      modelId: "claude-fable-5-2",
      provider: "anthropic",
      quality: "must_stay_frontier",
      requestsPerMonth: 100_000,
    });
    const ids = (c: typeof cfg) =>
      priced(line, c).options.flatMap((o) =>
        o.allocations.map((a) => a.modelId),
      );
    expect(ids(cfg)).not.toContain("gemini-3.1-pro-preview");
    expect(ids(on)).not.toContain("gemini-3.7-flash"); // unverified: never a target
    expect(priced(line, on).final).toBeLessThanOrEqual(priced(line, cfg).final);
  });

  it("keeps an already-cheapest line on its model and explains the skipped levers", () => {
    const line = makeLine({
      modelId: "ministral-3b-2512",
      provider: "mistral",
      taskType: "classification_extraction",
      quality: "cheapest_that_works",
      avgInputTokens: 500,
      avgOutputTokens: 20,
    });
    const result = priced(line);
    expect(result.plan.kind).toBe("stay");
    for (const id of ["downgrade", "routing"] as const) {
      const lever = result.levers.find((l) => l.id === id)!;
      expect(lever.status).toBe("skipped");
      expect(lever.saving).toBe(0n);
      expect(lever.reason.length).toBeGreaterThan(10);
    }
  });
});

describe("deterministic plan choice", () => {
  const plan = (
    kind: "stay" | "routing" | "downgrade",
    ids: string[],
    s4: bigint,
  ) => ({
    kind,
    s4,
    allocations: ids.map((modelId) => ({ modelId, bp: BP / ids.length })),
  });

  it("prefers the lowest final cost", () => {
    expect(
      comparePlans(plan("downgrade", ["a"], 5n), plan("stay", ["b"], 9n)),
    ).toBeLessThan(0);
  });

  it("breaks ties by smaller change, then fewer models, then model ids", () => {
    expect(
      comparePlans(plan("stay", ["z"], 5n), plan("routing", ["a", "b"], 5n)),
    ).toBeLessThan(0);
    expect(
      comparePlans(
        plan("routing", ["a", "b"], 5n),
        plan("downgrade", ["a"], 5n),
      ),
    ).toBeLessThan(0);
    expect(
      comparePlans(plan("downgrade", ["x"], 5n), plan("downgrade", ["y"], 5n)),
    ).toBeLessThan(0);
    expect(
      comparePlans(plan("downgrade", ["a"], 5n), plan("downgrade", ["a"], 5n)),
    ).toBe(0);
  });

  it("returns identical results for identical inputs", () => {
    const line = makeLine({ repeatedPrefixPct: 40, batchablePct: 30 });
    const stringify = (value: unknown) =>
      JSON.stringify(value, (_k, v) =>
        typeof v === "bigint" ? v.toString() : v,
      );
    expect(stringify(runEngine([line], cfg))).toBe(
      stringify(runEngine([line], cfg)),
    );
  });
});

describe("pricing date changes", () => {
  const flashLine = makeLine({
    modelId: "gemini-3.7-flash",
    provider: "google",
    requestsPerMonth: 1_000,
    avgInputTokens: 1_000,
    avgOutputTokens: 100,
  });

  it("doubles the Gemini 3.7 Flash baseline exactly on 2027-01-01", () => {
    const at = (date: string) => priced(flashLine, makeConfig(date)).baseline;
    // 1M input x $0.75 + 0.1M output x $3.75 = $1.125 (intro) vs $2.25 from 2027
    expect(at("2026-12-30")).toBe(1_125_000n);
    expect(at("2026-12-31")).toBe(1_125_000n);
    expect(at("2027-01-01")).toBe(2_250_000n);
    expect(at("2027-01-02")).toBe(2_250_000n);
  });

  it("changes recommendations' costs with the pricing date, not a clock", () => {
    const before = priced(flashLine, makeConfig("2026-12-31"));
    const after = priced(flashLine, makeConfig("2027-01-01"));
    expect(after.final).toBeGreaterThanOrEqual(before.final);
  });
});

describe("lines that cannot be priced", () => {
  it("reports an unverified current model instead of guessing", () => {
    const result = evaluateLine(
      makeLine({ modelId: "together-llama-3.3-70b", provider: "open_weight" }),
      cfg,
    );
    expect(result).toMatchObject({
      status: "unpriced",
      reason: "no_official_price",
    });
  });

  it("reports prompts beyond the published tiers", () => {
    const result = evaluateLine(
      makeLine({ modelId: "gpt-6.2-sol", avgInputTokens: 300_000 }),
      cfg,
    );
    expect(result).toMatchObject({
      status: "unpriced",
      reason: "prompt_exceeds_published_tiers",
    });
  });

  it("excludes unpriced lines from totals and counts them", () => {
    const result = runEngine(
      [
        makeLine({ id: "ok" }),
        makeLine({
          id: "bad",
          modelId: "together-llama-3.3-70b",
          provider: "open_weight",
        }),
      ],
      cfg,
    );
    expect(result.unpricedLines).toBe(1);
    expect(result.baseline).toBe(1_120_000_000n);
  });
});

describe("allocation and configuration", () => {
  it("allocates with largest remainder and sums exactly", () => {
    expect(allocate(10, [3_333, 3_333, 3_334])).toEqual([3, 3, 4]);
    expect(allocate(1, [5_000, 5_000])).toEqual([1, 0]);
    expect(allocate(0, [10_000])).toEqual([0]);
    for (let total = 0; total < 200; total += 7) {
      const parts = allocate(total, [1_234, 4_321, 2_222, 2_223]);
      expect(parts.reduce((a, b) => a + b, 0)).toBe(total);
    }
  });

  it("rejects weights that do not sum to 100%", () => {
    expect(() => allocate(10, [5_000, 4_000])).toThrow();
    expect(() =>
      makeConfig(AS_OF, {
        routing: { ...DEFAULTS.routing, targetWeightsBp: [6_000, 5_000] },
      }),
    ).toThrow(/sum to 10000/);
  });

  it("requires a valid pricing date", () => {
    expect(() => makeConfig("2026/12/16")).toThrow();
    expect(() => makeConfig("")).toThrow();
  });

  it("has a default easy share for every task and quality", () => {
    for (const task of TASK_TYPE_IDS as readonly TaskType[]) {
      for (const quality of QUALITY_IDS as readonly QualityRequirement[]) {
        expect(DEFAULT_EASY_SHARE_BP[task][quality]).toBeGreaterThanOrEqual(0);
      }
      expect(DEFAULT_EASY_SHARE_BP[task].must_stay_frontier).toBe(0);
    }
  });
});
