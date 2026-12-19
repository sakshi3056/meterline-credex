import { describe, expect, it } from "vitest";
import { makeConfig } from "@/lib/engine/config";
import { runEngine } from "@/lib/engine/engine";
import { usd } from "@/lib/pricing/money";
import type { WorkloadLine } from "@/lib/schemas/workload";
import { analyzeWorkload, isoDateLocal } from "./analyze";
import {
  formatBp,
  formatCount,
  formatTokens,
  formatUsd,
  formatUsdWhole,
  shareOfMaxBp,
} from "./format";
import {
  buildDashboard,
  dashboardMode,
  LOW_SAVINGS_THRESHOLD,
  METERLINE_THRESHOLD,
} from "./view-model";

const AS_OF = "2026-12-16";

function line(o: Partial<WorkloadLine> = {}): WorkloadLine {
  return {
    id: "l1",
    label: "Support bot",
    provider: "openai",
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 40_000,
    avgInputTokens: 1_500,
    avgOutputTokens: 400,
    taskType: "chat",
    quality: "good_enough",
    repeatedPrefixPct: 60,
    batchablePct: 20,
    ...o,
  };
}

describe("format", () => {
  it("formats micro-dollars exactly with half-up rounding", () => {
    expect(formatUsd(0n)).toBe("$0.00");
    expect(formatUsd(1_234_567_890_000n)).toBe("$1,234,567.89");
    expect(formatUsd(1_005_000n)).toBe("$1.01");
    expect(formatUsd(1_004_999n)).toBe("$1.00");
    expect(formatUsd(-2_500_000n)).toBe("-$2.50");
  });
  it("keeps four decimals under one dollar", () => {
    expect(formatUsd(62_500n)).toBe("$0.0625");
    expect(formatUsd(1n)).toBe("$0.0000");
    expect(formatUsd(999_950n)).toBe("$1.0000");
  });
  it("does not lose precision beyond Number.MAX_SAFE_INTEGER", () => {
    const huge = 9_007_199_254_740_993_000_000n; // 2^53+1 dollars
    expect(formatUsd(huge)).toBe("$9,007,199,254,740,993.00");
    expect(formatUsdWhole(huge)).toBe("$9,007,199,254,740,993");
  });
  it("formats basis points", () => {
    expect(formatBp(0)).toBe("0.0%");
    expect(formatBp(1234)).toBe("12.3%");
    expect(formatBp(1235)).toBe("12.4%");
    expect(formatBp(10_000)).toBe("100.0%");
    expect(formatBp(5_000)).toBe("50.0%");
  });
  it("formats counts and token volumes", () => {
    expect(formatCount(1234567)).toBe("1,234,567");
    expect(formatTokens(999n)).toBe("999");
    expect(formatTokens(60_000_000n)).toBe("60M");
    expect(formatTokens(1_250_000n)).toBe("1.25M");
    expect(formatTokens(3_400_000_000n)).toBe("3.4B");
  });
  it("computes bar widths from bigint without overflow", () => {
    expect(shareOfMaxBp(0n, 10n)).toBe(0);
    expect(shareOfMaxBp(-5n, 10n)).toBe(0);
    expect(shareOfMaxBp(5n, 10n)).toBe(5_000);
    expect(shareOfMaxBp(5n, 0n)).toBe(0);
  });
});

describe("analyzeWorkload", () => {
  it("matches runEngine exactly", () => {
    const lines = [line()];
    const out = analyzeWorkload(lines, AS_OF);
    expect(out.ok).toBe(true);
    if (out.ok) {
      expect(out.result).toEqual(runEngine(lines, makeConfig(AS_OF)));
    }
  });
  it("rejects empty input and bad dates without throwing", () => {
    expect(analyzeWorkload([], AS_OF).ok).toBe(false);
    expect(analyzeWorkload([line()], "12/16/2026").ok).toBe(false);
  });
  it("formats a local date", () => {
    expect(isoDateLocal(new Date(2027, 0, 1))).toBe("2027-01-01");
    expect(isoDateLocal(new Date(2026, 11, 9))).toBe("2026-12-09");
  });
});

describe("buildDashboard", () => {
  const lines = [
    line(),
    line({
      id: "l2",
      label: "Extractor",
      taskType: "classification_extraction",
      modelId: "gpt-6.2-sol",
      requestsPerMonth: 200_000,
      batchablePct: 80,
      repeatedPrefixPct: 0,
    }),
  ];
  const result = runEngine(lines, makeConfig(AS_OF));
  const d = buildDashboard(result, lines);

  it("headline strings come straight from the engine result", () => {
    expect(d.headline.monthlyBaseline).toBe(formatUsd(result.baseline));
    expect(d.headline.monthlyOptimized).toBe(formatUsd(result.final));
    expect(d.headline.monthlySavings).toBe(formatUsd(result.monthlySavings));
    expect(d.headline.annualSavings).toBe(formatUsdWhole(result.annualSavings));
    expect(d.headline.savingsPct).toBe(formatBp(result.savingsBp));
    expect(result.baseline - result.final).toBe(result.monthlySavings);
  });
  it("separates provider-priced savings from the Meterline offer", () => {
    expect(result.providerPricedSavings + result.meterlineAssumedSavings).toBe(
      result.monthlySavings,
    );
    expect(d.levers.filter((l) => l.assumed).map((l) => l.id)).toEqual([
      "committed_capacity",
    ]);
  });
  it("charts every lever and the amounts reconcile to total savings", () => {
    expect(d.levers.map((l) => l.id)).toEqual([
      "downgrade",
      "routing",
      "caching",
      "batch",
      "committed_capacity",
    ]);
    const sum = result.levers.reduce((t, l) => t + l.saving, 0n);
    expect(sum).toBe(result.monthlySavings);
    for (const l of d.levers) {
      expect(l.widthBp).toBeGreaterThanOrEqual(0);
      expect(l.widthBp).toBeLessThanOrEqual(10_000);
    }
  });
  it("builds one breakdown per priced line with up to three options", () => {
    expect(d.lines).toHaveLength(2);
    const first = d.lines[0]!;
    expect(first.currentModel).toBe("GPT-6.3 Astra");
    expect(first.requests).toBe("40,000");
    expect(first.inputTokens).toBe("60M");
    expect(first.outputTokens).toBe("16M");
    expect(first.alternatives.length).toBeGreaterThan(0);
    expect(first.alternatives.length).toBeLessThanOrEqual(3);
    expect(first.alternatives[0]!.isRecommended).toBe(true);
    for (const alt of first.alternatives) {
      for (const m of alt.models) {
        expect(m.inputPer1M).toMatch(/^\$\d/);
        expect(m.tier).not.toBe("Unknown");
      }
    }
  });
  it("lists assumptions including the separate Meterline offer", () => {
    const text = d.assumptions.join(" ");
    expect(text).toContain("2026-12-16");
    expect(text).toMatch(/Meterline committed capacity/);
    expect(text).toMatch(/not provider pricing/);
  });
});

describe("dashboardMode", () => {
  it("is meterline above $1,000 of monthly savings", () => {
    const big = [line({ requestsPerMonth: 5_000_000, repeatedPrefixPct: 80 })];
    const r = runEngine(big, makeConfig(AS_OF));
    expect(r.monthlySavings).toBeGreaterThan(METERLINE_THRESHOLD);
    expect(dashboardMode(r)).toBe("meterline");
  });
  it("is efficient when savings are under $50", () => {
    const tiny = [
      line({
        requestsPerMonth: 100,
        modelId: "gpt-6-luna",
        quality: "cheapest_that_works",
      }),
    ];
    const r = runEngine(tiny, makeConfig(AS_OF));
    expect(r.monthlySavings).toBeLessThan(LOW_SAVINGS_THRESHOLD);
    expect(dashboardMode(r)).toBe("efficient");
  });
  it("is efficient when no line changes model", () => {
    const stay = [
      line({
        modelId: "gpt-6-luna",
        quality: "must_stay_frontier",
        repeatedPrefixPct: 0,
        batchablePct: 0,
      }),
    ];
    const r = runEngine(stay, makeConfig(AS_OF));
    expect(r.lines[0]!.status === "priced" && r.lines[0]!.plan.kind).toBe(
      "stay",
    );
    expect(dashboardMode(r)).toBe("efficient");
  });
  it("is unpriced when no line has an official price", () => {
    const together = [
      line({ provider: "open_weight", modelId: "together-llama-3.3-70b" }),
    ];
    const r = runEngine(together, makeConfig(AS_OF));
    expect(r.unpricedLines).toBe(1);
    expect(dashboardMode(r)).toBe("unpriced");
    const d = buildDashboard(r, together);
    expect(d.lines).toHaveLength(0);
    expect(d.unpriced).toHaveLength(1);
  });
  it("keeps priced lines in totals and flags unpriced ones", () => {
    const mixed = [
      line(),
      line({
        id: "u",
        provider: "open_weight",
        modelId: "together-llama-3.3-70b",
      }),
    ];
    const r = runEngine(mixed, makeConfig(AS_OF));
    const d = buildDashboard(r, mixed);
    expect(d.lines).toHaveLength(1);
    expect(d.unpriced).toHaveLength(1);
    expect(r.baseline).toBe(
      r.lines
        .flatMap((l) => (l.status === "priced" ? [l.baseline] : []))
        .reduce((a, b) => a + b, 0n),
    );
  });
  it("thresholds are the assignment values", () => {
    expect(METERLINE_THRESHOLD).toBe(usd("1000"));
    expect(LOW_SAVINGS_THRESHOLD).toBe(usd("50"));
  });
});
