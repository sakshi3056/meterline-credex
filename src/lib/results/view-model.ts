/**
 * Turns an engine WorkloadResult into display strings and chart geometry.
 * No cost arithmetic beyond display (token volumes, bar widths) lives here:
 * every dollar figure is read straight from the engine result.
 */
import { getModel } from "@/lib/catalog/models";
import { DEFAULTS } from "@/lib/engine/config";
import type {
  LeverId,
  PlanKind,
  PlanOption,
  PricedLineResult,
  UnpricedLineResult,
  WorkloadResult,
} from "@/lib/engine/types";
import { TASK_TYPE_LABELS, TIER_LABELS } from "@/lib/catalog/options";
import { getModelPricing } from "@/lib/pricing/data";
import { formatMicro, usd } from "@/lib/pricing/money";
import { resolveSheet } from "@/lib/pricing/resolve";
import type { WorkloadLine } from "@/lib/schemas/workload";
import {
  formatBp,
  formatCount,
  formatTokens,
  formatUsd,
  formatUsdWhole,
  shareOfMaxBp,
} from "./format";

/** Product thresholds from the assignment. */
export const METERLINE_THRESHOLD = usd("1000");
export const LOW_SAVINGS_THRESHOLD = usd("50");

export type DashboardMode = "unpriced" | "efficient" | "standard" | "meterline";

export const LEVER_LABELS: Record<LeverId, string> = {
  downgrade: "Model downgrade",
  routing: "Model routing",
  caching: "Prompt caching",
  batch: "Batch pricing",
  committed_capacity: "Meterline committed capacity (assumed)",
};

const KIND_LABELS: Record<PlanKind, string> = {
  stay: "Stay on current model",
  downgrade: "Move to a cheaper model",
  routing: "Route easy requests to smaller models",
};

export interface Headline {
  monthlyBaseline: string;
  monthlyOptimized: string;
  monthlySavings: string;
  annualSavings: string;
  savingsPct: string;
  providerPricedSavings: string;
  meterlineAssumedSavings: string;
  /** Savings if the Meterline offer is ignored. */
  providerPricedPct: string;
}

export interface AlternativeView {
  rank: number;
  kind: PlanKind;
  title: string;
  isRecommended: boolean;
  models: Array<{
    name: string;
    sharePct: string;
    tier: string;
    inputPer1M: string;
    outputPer1M: string;
  }>;
  finalCost: string;
  saving: string;
  tradeoffs: readonly string[];
}

export interface LineView {
  lineId: string;
  label: string;
  currentModel: string;
  taskType: string;
  requests: string;
  inputTokens: string;
  outputTokens: string;
  baseline: string;
  final: string;
  savings: string;
  savingsPct: string;
  recommendation: string;
  explanation: string[];
  alternatives: AlternativeView[];
  levers: Array<{
    label: string;
    saving: string;
    applied: boolean;
    reason: string;
  }>;
}

export interface UnpricedView {
  lineId: string;
  label: string;
  message: string;
}

export interface LeverBar {
  id: LeverId;
  label: string;
  saving: string;
  widthBp: number;
  assumed: boolean;
}

export interface Dashboard {
  mode: DashboardMode;
  asOf: string;
  headline: Headline;
  lines: LineView[];
  unpriced: UnpricedView[];
  levers: LeverBar[];
  assumptions: string[];
}

export function dashboardMode(result: WorkloadResult): DashboardMode {
  const priced = result.lines.filter((l) => l.status === "priced");
  if (priced.length === 0) return "unpriced";
  if (result.monthlySavings > METERLINE_THRESHOLD) return "meterline";
  const allStay = priced.every((l) => l.plan.kind === "stay");
  if (result.monthlySavings < LOW_SAVINGS_THRESHOLD || allStay) {
    return "efficient";
  }
  return "standard";
}

function modelName(id: string): string {
  return getModel(id)?.name ?? id;
}

function describeOption(
  option: PlanOption,
  rank: number,
  recommended: PlanKind,
  line: WorkloadLine,
  asOf: string,
): AlternativeView {
  return {
    rank,
    kind: option.kind,
    title: KIND_LABELS[option.kind],
    isRecommended: rank === 1 && option.kind === recommended,
    models: option.allocations.map((a) => {
      const model = getModel(a.modelId);
      const pricing = getModelPricing(a.modelId);
      const sheet = pricing
        ? resolveSheet(pricing, asOf, line.avgInputTokens)
        : null;
      return {
        name: modelName(a.modelId),
        sharePct: formatBp(a.bp),
        tier: model ? TIER_LABELS[model.tier] : "Unknown",
        inputPer1M:
          sheet && sheet.ok
            ? `$${formatMicro(sheet.sheet.standard.input)}`
            : "n/a",
        outputPer1M:
          sheet && sheet.ok
            ? `$${formatMicro(sheet.sheet.standard.output)}`
            : "n/a",
      };
    }),
    finalCost: formatUsd(option.finalCost),
    saving: formatUsd(option.saving),
    tradeoffs: option.tradeoffs,
  };
}

function explain(r: PricedLineResult, name: string): string[] {
  const out: string[] = [];
  if (r.plan.kind === "stay") {
    out.push(
      `No cheaper option that meets your quality requirement beat ${name} on cost, so it stays.`,
    );
  } else {
    out.push(
      `${KIND_LABELS[r.plan.kind]}: ${r.plan.allocations
        .map((a) => `${modelName(a.modelId)} (${formatBp(a.bp)})`)
        .join(", ")}.`,
    );
  }
  for (const lever of r.levers) {
    if (lever.status === "applied" && lever.saving > 0n) {
      out.push(`${LEVER_LABELS[lever.id]}: ${lever.reason}`);
    }
  }
  return out;
}

function lineView(
  r: PricedLineResult,
  line: WorkloadLine,
  asOf: string,
): LineView {
  const requests = BigInt(line.requestsPerMonth);
  const name = modelName(line.modelId);
  return {
    lineId: r.lineId,
    label: r.label,
    currentModel: name,
    taskType: TASK_TYPE_LABELS[line.taskType],
    requests: formatCount(requests),
    inputTokens: formatTokens(requests * BigInt(line.avgInputTokens)),
    outputTokens: formatTokens(requests * BigInt(line.avgOutputTokens)),
    baseline: formatUsd(r.baseline),
    final: formatUsd(r.final),
    savings: formatUsd(r.savings),
    savingsPct: formatBp(r.savingsBp),
    recommendation:
      r.plan.kind === "stay"
        ? `Keep ${name}`
        : r.plan.allocations.map((a) => modelName(a.modelId)).join(" + "),
    explanation: explain(r, name),
    alternatives: r.options
      .slice(0, 3)
      .map((o, i) => describeOption(o, i + 1, r.plan.kind, line, asOf)),
    levers: r.levers.map((l) => ({
      label: LEVER_LABELS[l.id],
      saving: formatUsd(l.saving),
      applied: l.status === "applied",
      reason: l.reason,
    })),
  };
}

export function buildAssumptions(result: WorkloadResult): string[] {
  const c = DEFAULTS;
  return [
    `Levers are applied in this order: model change first (downgrade or routing), then caching, then batch, then the assumed Meterline discount. Caching and batch are priced on the model you would actually move to, so savings on a model you replace are never counted, and each lever is measured on what the one before it left.`,
    `Prices are official provider list prices checked 2026-12-16, applied as of ${result.asOf}. Sources are listed in PRICING_SOURCES.md.`,
    `Estimates assume your stated request counts and average token sizes stay constant for a 30-day month.`,
    `Routing assumes an easy-request share set by task type and quality requirement (judgment, not a benchmark); targets are split ${c.routing.targetWeightsBp
      .map((w) => formatBp(w))
      .join(" / ")}.`,
    `Caching assumes a ${formatBp(c.caching.assumedHitRateBp)} hit rate where the provider publishes no cache lifetime, and at most ${formatBp(c.caching.maxHitRateBp)} otherwise; it is skipped when the repeated prefix is below the provider minimum.`,
    `Batch pricing applies only to the share you marked batchable and only where the provider publishes batch prices.`,
    `Meterline committed capacity is an assumed ${formatBp(c.committedCapacity.discountBp)} discount on qualifying realtime spend. It is a Meterline offer, not provider pricing, and is shown separately.`,
    `Quality tiers (flagship, mid, small) are our judgment, not benchmark results. Validate any change on your own data before switching.`,
  ];
}

export function buildDashboard(
  result: WorkloadResult,
  lines: readonly WorkloadLine[],
): Dashboard {
  const byId = new Map(lines.map((l) => [l.id, l]));
  const views: LineView[] = [];
  const unpriced: UnpricedView[] = [];
  for (const r of result.lines) {
    if (r.status === "unpriced") {
      const u: UnpricedLineResult = r;
      unpriced.push({ lineId: u.lineId, label: u.label, message: u.message });
      continue;
    }
    const line = byId.get(r.lineId);
    if (line) views.push(lineView(r, line, result.asOf));
  }
  // Every lever is charted (downgrade included) so the bars reconcile.
  const allMax = result.levers.reduce(
    (m, l) => (l.saving > m ? l.saving : m),
    0n,
  );
  const baseline = result.baseline;
  const providerBp =
    baseline > 0n
      ? Number((result.providerPricedSavings * 10_000n) / baseline)
      : 0;
  return {
    mode: dashboardMode(result),
    asOf: result.asOf,
    headline: {
      monthlyBaseline: formatUsd(result.baseline),
      monthlyOptimized: formatUsd(result.final),
      monthlySavings: formatUsd(result.monthlySavings),
      annualSavings: formatUsdWhole(result.annualSavings),
      savingsPct: formatBp(result.savingsBp),
      providerPricedSavings: formatUsd(result.providerPricedSavings),
      meterlineAssumedSavings: formatUsd(result.meterlineAssumedSavings),
      providerPricedPct: formatBp(providerBp),
    },
    lines: views,
    unpriced,
    levers: result.levers.map((l) => ({
      id: l.id,
      label: LEVER_LABELS[l.id],
      saving: formatUsd(l.saving),
      widthBp: shareOfMaxBp(l.saving, allMax),
      assumed: l.assumedMeterlineOffer,
    })),
    assumptions: buildAssumptions(result),
  };
}
