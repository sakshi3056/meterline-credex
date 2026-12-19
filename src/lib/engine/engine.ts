/**
 * Deterministic cost engine. Pure: no clock, no network, no randomness, no
 * LLM. Same inputs and config always give byte-identical results.
 *
 * Per line:
 *  1. Baseline = every request at the current model's standard list price.
 *  2. Candidate plans (Stay, Downgrade to one eligible model, Partial
 *     Routing) each fix ONE traffic allocation up front. Each request sits in
 *     exactly one (model, realtime|batch) segment, so no lever can claim
 *     savings on requests another lever already moved.
 *  3. Every plan is priced through the same pipeline:
 *       list price -> routing/downgrade -> caching -> batch -> capacity.
 *  4. The plan with the lowest FINAL cost wins (tie-breaks in comparePlans).
 *  5. Lever saving = cost entering the step − cost leaving it, so the savings
 *     sum to baseline − final exactly. Nothing is added independently.
 */
import { MODELS, getModel, type ModelEntry } from "@/lib/catalog/models";
import { getModelPricing } from "@/lib/pricing/data";
import { resolveSheet } from "@/lib/pricing/resolve";
import type { WorkloadLine } from "@/lib/schemas/workload";
import { allocate, pctToBp } from "./allocation";
import {
  BP,
  MIN_TIER,
  TIER_RANK,
  validateConfig,
  type EngineConfig,
} from "./config";
import { baseCost, evaluateModelBlock } from "./segment";
import {
  LEVER_ORDER,
  type LeverId,
  type LeverResult,
  type LeverTotal,
  type LineResult,
  type PlanAllocation,
  type PlanKind,
  type PlanOption,
  type PricedLineResult,
  type SegmentEval,
  type UnpricedReason,
  type WorkloadResult,
} from "./types";
import { formatMicro } from "@/lib/pricing/money";

interface EvaluatedPlan {
  readonly kind: PlanKind;
  readonly allocations: readonly PlanAllocation[];
  readonly segments: readonly SegmentEval[];
  readonly s1: bigint;
  readonly s2: bigint;
  readonly s3: bigint;
  readonly s4: bigint;
}

const KIND_RANK: Record<PlanKind, number> = {
  stay: 0,
  routing: 1,
  downgrade: 2,
};

const UNPRICED_MESSAGES: Record<UnpricedReason, string> = {
  no_official_price:
    "No official price is available for this model, so this line cannot be costed.",
  no_price_for_date:
    "The provider has no published price covering the pricing date.",
  prompt_exceeds_published_tiers:
    "The average prompt is larger than the published price tiers for this model.",
};

/**
 * Deterministic plan choice. Lowest final cost wins. Ties: prefer the
 * smaller change (Stay, then Routing, then Downgrade), then fewer models,
 * then the lexicographically smaller model-id list.
 */
export function comparePlans(
  a: Pick<EvaluatedPlan, "kind" | "allocations" | "s4">,
  b: Pick<EvaluatedPlan, "kind" | "allocations" | "s4">,
): number {
  if (a.s4 !== b.s4) return a.s4 < b.s4 ? -1 : 1;
  if (a.kind !== b.kind) return KIND_RANK[a.kind] - KIND_RANK[b.kind];
  if (a.allocations.length !== b.allocations.length) {
    return a.allocations.length - b.allocations.length;
  }
  const ids = (p: Pick<EvaluatedPlan, "allocations">) =>
    p.allocations.map((x) => x.modelId).join("|");
  const [ia, ib] = [ids(a), ids(b)];
  return ia < ib ? -1 : ia > ib ? 1 : 0;
}

function equalWeights(count: number): number[] {
  const base = Math.floor(BP / count);
  const extra = BP - base * count;
  return Array.from({ length: count }, (_, i) => base + (i < extra ? 1 : 0));
}

function isAllowedTarget(
  model: ModelEntry,
  line: WorkloadLine,
  minTier: ModelEntry["tier"],
  cfg: EngineConfig,
): boolean {
  if (model.id === line.modelId) return false;
  if (TIER_RANK[model.tier] < TIER_RANK[minTier]) return false;
  const pricing = getModelPricing(model.id);
  if (!pricing) return false;
  const statusOk =
    pricing.status === "current" ||
    (pricing.status === "preview" && cfg.allowPreviewTargets);
  if (!statusOk) return false;
  return resolveSheet(pricing, cfg.asOf, line.avgInputTokens).ok;
}

/** Standard list-price cost of the whole line on one model (ranking aid). */
function fullLineStandardCost(
  line: WorkloadLine,
  modelId: string,
  cfg: EngineConfig,
): bigint | null {
  const pricing = getModelPricing(modelId);
  if (!pricing) return null;
  const resolved = resolveSheet(pricing, cfg.asOf, line.avgInputTokens);
  if (!resolved.ok) return null;
  return baseCost(resolved.sheet.standard, BigInt(line.requestsPerMonth), line);
}

function evaluatePlan(
  line: WorkloadLine,
  kind: PlanKind,
  allocations: readonly PlanAllocation[],
  cfg: EngineConfig,
): EvaluatedPlan | UnpricedReason {
  const perModel = allocate(
    line.requestsPerMonth,
    allocations.map((a) => a.bp),
  );
  const batchBp = pctToBp(line.batchablePct);
  const segments: SegmentEval[] = [];
  for (const [index, allocation] of allocations.entries()) {
    const requests = perModel[index] ?? 0;
    if (requests === 0) continue;
    const [batchRequests = 0] = allocate(requests, [batchBp, BP - batchBp]);
    const block = evaluateModelBlock({
      line,
      modelId: allocation.modelId,
      requests,
      batchRequests,
      cfg,
    });
    if (!block.ok) return block.reason;
    segments.push(...block.segments);
  }
  const sum = (pick: (s: SegmentEval) => bigint) =>
    segments.reduce((total, s) => total + pick(s), 0n);
  return {
    kind,
    allocations,
    segments,
    s1: sum((s) => s.c0),
    s2: sum((s) => s.c1),
    s3: sum((s) => s.c2),
    s4: sum((s) => s.c3),
  };
}

function describeTradeoffs(
  line: WorkloadLine,
  kind: PlanKind,
  allocations: readonly PlanAllocation[],
): string[] {
  const current = getModel(line.modelId);
  const notes: string[] = [];
  if (kind === "stay") {
    notes.push("No model change: no quality or integration risk.");
  }
  for (const allocation of allocations) {
    const model = getModel(allocation.modelId);
    if (!model || model.id === line.modelId) continue;
    const share = `${allocation.bp / 100}% of requests`;
    if (current && TIER_RANK[model.tier] < TIER_RANK[current.tier]) {
      notes.push(
        `${model.name} (${share}) is a ${model.tier}-tier model versus your ${current.tier}-tier model; allowed by your "${line.quality}" requirement for ${line.taskType}.`,
      );
    } else {
      notes.push(
        `${model.name} (${share}) is the same tier as your current model.`,
      );
    }
    if (current && model.provider !== current.provider) {
      notes.push(
        `Moving to ${model.name} means integrating a second provider.`,
      );
    }
    if (getModelPricing(model.id)?.status === "preview") {
      notes.push(
        `${model.name} is a preview model: price and availability may change.`,
      );
    }
  }
  if (kind === "routing") {
    notes.push(
      "Routing needs a classifier or rule that decides which requests count as easy; the split is an assumption.",
    );
  }
  return notes;
}

function uniqueJoin(values: readonly string[]): string {
  return [...new Set(values)].join("; ");
}

function buildLevers(
  line: WorkloadLine,
  baseline: bigint,
  plan: EvaluatedPlan,
  flags: {
    downgradeExisted: boolean;
    easyShareBp: number;
    routingExisted: boolean;
  },
  cfg: EngineConfig,
): LeverResult[] {
  const make = (
    id: LeverId,
    before: bigint,
    after: bigint,
    appliedReason: string,
    skippedReason: string,
  ): LeverResult => ({
    id,
    status: before - after > 0n ? "applied" : "skipped",
    reason: before - after > 0n ? appliedReason : skippedReason,
    before,
    after,
    saving: before - after,
    assumedMeterlineOffer: id === "committed_capacity",
  });

  const names = plan.allocations
    .filter((a) => a.modelId !== line.modelId)
    .map((a) => `${getModel(a.modelId)?.name ?? a.modelId} (${a.bp / 100}%)`)
    .join(", ");
  const moved = plan.kind === "stay" ? baseline : plan.s1;
  const isDowngrade = plan.kind === "downgrade";
  const isRouting = plan.kind === "routing";

  const stayNote = flags.downgradeExisted
    ? "Eligible models were priced, but none gave a lower final cost after caching, batch and capacity."
    : `No quality-eligible model is cheaper at list price on ${cfg.asOf}.`;

  const downgrade = make(
    "downgrade",
    baseline,
    isDowngrade ? moved : baseline,
    `Whole line moves to ${names}; the model meets the ${MIN_TIER[line.taskType][line.quality]}-tier minimum for ${line.taskType} / ${line.quality}.`,
    isRouting
      ? "Skipped: this line uses partial routing, and a whole-line move and routing never claim the same requests."
      : stayNote,
  );
  const routingBefore = downgrade.after;
  const routing = make(
    "routing",
    routingBefore,
    isRouting ? moved : routingBefore,
    `${flags.easyShareBp / 100}% of requests (assumed easy) route to ${names}; the rest stay on the current model.`,
    isDowngrade
      ? "Skipped: this line is a whole-line downgrade, which already moves every request."
      : flags.easyShareBp === 0
        ? `Routing is off for ${line.taskType} with "${line.quality}" (assumed easy share is 0%).`
        : flags.routingExisted
          ? "Routing was priced but did not give a lower final cost."
          : "No eligible small model is cheaper than the current model.",
  );
  const caching = make(
    "caching",
    routing.after,
    plan.s2,
    "Repeated prefix priced as cache reads and writes at the provider's published cache rates.",
    uniqueJoin(plan.segments.map((s) => `${s.modelId}: ${s.cacheNote}`)) ||
      "no traffic",
  );
  const batch = make(
    "batch",
    caching.after,
    plan.s3,
    "Traffic that can wait up to 24h priced at the provider's published batch rates.",
    line.batchablePct === 0
      ? "No traffic is marked as able to wait 24 hours."
      : uniqueJoin(
          plan.segments
            .filter((s) => s.mode === "batch")
            .map((s) => `${s.modelId}: ${s.batchNote}`),
        ),
  );
  const rate = cfg.committedCapacity.discountBp / 100;
  const qualifying = plan.segments
    .filter((s) => s.capacityQualifies)
    .reduce((t, s) => t + s.c2, 0n);
  const capacity = make(
    "committed_capacity",
    batch.after,
    plan.s4,
    `ASSUMED Meterline offer: flat ${rate}% off $${formatMicro(qualifying)} of qualifying remaining spend, applied once. Not a provider price.`,
    uniqueJoin(
      plan.segments
        .filter((s) => !s.capacityQualifies)
        .map((s) => `${s.modelId} ${s.mode}: ${s.capacityNote}`),
    ) || "no qualifying spend",
  );
  return [downgrade, routing, caching, batch, capacity];
}

export function evaluateLine(
  line: WorkloadLine,
  cfg: EngineConfig,
): LineResult {
  const label = line.label || line.modelId;
  const currentPricing = getModelPricing(line.modelId);
  const currentResolution = currentPricing
    ? resolveSheet(currentPricing, cfg.asOf, line.avgInputTokens)
    : null;
  if (!currentResolution || !currentResolution.ok) {
    const reason: UnpricedReason = currentResolution
      ? currentResolution.reason
      : "no_official_price";
    return {
      status: "unpriced",
      lineId: line.id,
      label,
      reason,
      message: UNPRICED_MESSAGES[reason],
    };
  }

  const baseline = baseCost(
    currentResolution.sheet.standard,
    BigInt(line.requestsPerMonth),
    line,
  );
  const minTier = MIN_TIER[line.taskType][line.quality];
  const easyShareBp = cfg.routing.easyShareBp[line.taskType][line.quality];

  const stayAllocation: PlanAllocation[] = [{ modelId: line.modelId, bp: BP }];
  const candidates: Array<{ kind: PlanKind; allocations: PlanAllocation[] }> = [
    { kind: "stay", allocations: stayAllocation },
  ];

  // Whole-line downgrade candidates: every quality-eligible, cheaper model.
  let downgradeExisted = false;
  for (const model of MODELS) {
    if (!isAllowedTarget(model, line, minTier, cfg)) continue;
    const cost = fullLineStandardCost(line, model.id, cfg);
    if (cost === null || cost >= baseline) continue;
    downgradeExisted = true;
    candidates.push({
      kind: "downgrade",
      allocations: [{ modelId: model.id, bp: BP }],
    });
  }

  // One partial-routing candidate: the assumed easy share, split by the
  // configured weights across the cheapest eligible small-or-larger models.
  let routingExisted = false;
  if (easyShareBp > 0) {
    const pool = MODELS.filter((m) => isAllowedTarget(m, line, "small", cfg))
      .map((m) => ({ id: m.id, cost: fullLineStandardCost(line, m.id, cfg) }))
      .filter(
        (m): m is { id: string; cost: bigint } =>
          m.cost !== null && m.cost < baseline,
      )
      .sort((a, b) =>
        a.cost !== b.cost ? (a.cost < b.cost ? -1 : 1) : a.id < b.id ? -1 : 1,
      )
      .slice(0, cfg.routing.maxTargets);
    if (pool.length > 0) {
      routingExisted = true;
      const weights =
        pool.length === cfg.routing.maxTargets
          ? cfg.routing.targetWeightsBp
          : equalWeights(pool.length);
      const routed = allocate(easyShareBp, weights);
      const allocations: PlanAllocation[] = [
        { modelId: line.modelId, bp: BP - easyShareBp },
        ...pool.map((m, i) => ({ modelId: m.id, bp: routed[i] ?? 0 })),
      ].filter((a) => a.bp > 0);
      candidates.push({ kind: "routing", allocations });
    }
  }

  const evaluated: EvaluatedPlan[] = [];
  for (const candidate of candidates) {
    const result = evaluatePlan(
      line,
      candidate.kind,
      candidate.allocations,
      cfg,
    );
    if (typeof result === "string") continue;
    // A model switch must not raise the list-price cost.
    if (candidate.kind !== "stay" && result.s1 > baseline) continue;
    evaluated.push(result);
  }
  evaluated.sort(comparePlans);
  const best = evaluated[0];
  if (!best) {
    return {
      status: "unpriced",
      lineId: line.id,
      label,
      reason: "no_official_price",
      message: UNPRICED_MESSAGES.no_official_price,
    };
  }

  const toOption = (plan: EvaluatedPlan): PlanOption => ({
    kind: plan.kind,
    allocations: plan.allocations,
    finalCost: plan.s4,
    saving: baseline - plan.s4,
    tradeoffs: describeTradeoffs(line, plan.kind, plan.allocations),
  });

  const levers = buildLevers(
    line,
    baseline,
    best,
    { downgradeExisted, easyShareBp, routingExisted },
    cfg,
  );
  const savings = baseline - best.s4;
  const result: PricedLineResult = {
    status: "priced",
    lineId: line.id,
    label,
    baseline,
    final: best.s4,
    savings,
    savingsBp: baseline > 0n ? Number((savings * 10_000n) / baseline) : 0,
    plan: toOption(best),
    levers,
    segments: best.segments,
    options: evaluated.slice(0, 3).map(toOption),
    currentModelStatus: currentPricing?.status ?? "unverified",
    inputs: {
      taskType: line.taskType,
      quality: line.quality,
      minTierForMove: minTier,
      easyShareBp,
    },
  };
  return result;
}

export function runEngine(
  lines: readonly WorkloadLine[],
  cfg: EngineConfig,
): WorkloadResult {
  validateConfig(cfg);
  const results = lines.map((line) => evaluateLine(line, cfg));
  const priced = results.filter(
    (r): r is PricedLineResult => r.status === "priced",
  );
  const baseline = priced.reduce((t, r) => t + r.baseline, 0n);
  const final = priced.reduce((t, r) => t + r.final, 0n);
  const monthlySavings = baseline - final;
  const levers: LeverTotal[] = LEVER_ORDER.map((id) => ({
    id,
    saving: priced.reduce(
      (t, r) => t + (r.levers.find((l) => l.id === id)?.saving ?? 0n),
      0n,
    ),
    assumedMeterlineOffer: id === "committed_capacity",
  }));
  const meterlineAssumedSavings =
    levers.find((l) => l.id === "committed_capacity")?.saving ?? 0n;
  return {
    asOf: cfg.asOf,
    lines: results,
    unpricedLines: results.length - priced.length,
    baseline,
    final,
    monthlySavings,
    annualSavings: monthlySavings * 12n,
    savingsBp:
      baseline > 0n ? Number((monthlySavings * 10_000n) / baseline) : 0,
    levers,
    providerPricedSavings: monthlySavings - meterlineAssumedSavings,
    meterlineAssumedSavings,
  };
}
