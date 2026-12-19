/**
 * Every engine assumption lives here, named and typed, so a result can state
 * exactly what it assumed. These are ASSUMPTIONS, not provider data:
 * provider prices live in src/lib/pricing and trace to official pages.
 */
import type { ProviderId, ModelTier } from "@/lib/catalog/models";
import type { QualityRequirement, TaskType } from "@/lib/catalog/options";
import { isIsoDate } from "@/lib/pricing/resolve";

export const BP = 10_000;

export const TIER_RANK: Record<ModelTier, number> = {
  small: 0,
  mid: 1,
  flagship: 2,
};

/**
 * Minimum model tier for a whole-line move, per task type and quality
 * requirement. JUDGMENT, not benchmark output: see MODEL_TIERS.md.
 */
export const MIN_TIER: Record<
  TaskType,
  Record<QualityRequirement, ModelTier>
> = {
  chat: {
    must_stay_frontier: "flagship",
    good_enough: "mid",
    cheapest_that_works: "small",
  },
  classification_extraction: {
    must_stay_frontier: "flagship",
    good_enough: "small",
    cheapest_that_works: "small",
  },
  summarization: {
    must_stay_frontier: "flagship",
    good_enough: "mid",
    cheapest_that_works: "small",
  },
  code_generation: {
    must_stay_frontier: "flagship",
    good_enough: "mid",
    cheapest_that_works: "mid",
  },
  rag_qa: {
    must_stay_frontier: "flagship",
    good_enough: "mid",
    cheapest_that_works: "small",
  },
  agentic: {
    must_stay_frontier: "flagship",
    good_enough: "flagship",
    cheapest_that_works: "mid",
  },
};

/**
 * Share of requests (basis points) assumed "easy" enough to route to a small
 * model, per task type and quality requirement. ASSUMED defaults: no public
 * dataset gives a universal easy-request share. Rationale in ARCHITECTURE.md.
 * 0 = never route. must_stay_frontier and agentic never route; classification
 * is 0 because its minimum tier is already small, so a whole-line move
 * dominates partial routing.
 */
export const DEFAULT_EASY_SHARE_BP: Record<
  TaskType,
  Record<QualityRequirement, number>
> = {
  chat: {
    must_stay_frontier: 0,
    good_enough: 4_000,
    cheapest_that_works: 6_000,
  },
  classification_extraction: {
    must_stay_frontier: 0,
    good_enough: 0,
    cheapest_that_works: 0,
  },
  summarization: {
    must_stay_frontier: 0,
    good_enough: 3_000,
    cheapest_that_works: 5_000,
  },
  code_generation: {
    must_stay_frontier: 0,
    good_enough: 1_500,
    cheapest_that_works: 3_000,
  },
  rag_qa: {
    must_stay_frontier: 0,
    good_enough: 3_000,
    cheapest_that_works: 5_000,
  },
  agentic: { must_stay_frontier: 0, good_enough: 0, cheapest_that_works: 0 },
};

export interface EngineConfig {
  /** Pricing date, YYYY-MM-DD. Required: the engine never reads a clock. */
  readonly asOf: string;
  readonly routing: {
    /** Max distinct models the routed ("easy") share is split across. */
    readonly maxTargets: number;
    /** Split of the routed share across targets; must sum to 10,000 bp. */
    readonly targetWeightsBp: readonly number[];
    readonly easyShareBp: Record<TaskType, Record<QualityRequirement, number>>;
  };
  readonly caching: {
    /** Days per month used to derive cache windows from a TTL. */
    readonly monthDays: number;
    /** Ceiling on the hit rate even when volume would allow more. */
    readonly maxHitRateBp: number;
    /** Hit rate assumed when the provider publishes no TTL. */
    readonly assumedHitRateBp: number;
  };
  /** Allow preview models as recommendation targets. */
  readonly allowPreviewTargets: boolean;
  /** Meterline's ASSUMED commercial offer. Not a provider price. */
  readonly committedCapacity: {
    readonly discountBp: number;
    readonly eligibleProviders: readonly ProviderId[];
    /** Preview models are excluded: Meterline resells GA capacity. */
    readonly includePreview: boolean;
    /** Batch traffic already carries a provider discount, so it is excluded. */
    readonly applyToBatchTraffic: boolean;
  };
}

export const DEFAULTS: Omit<EngineConfig, "asOf"> = {
  routing: {
    maxTargets: 2,
    targetWeightsBp: [5_000, 5_000],
    easyShareBp: DEFAULT_EASY_SHARE_BP,
  },
  caching: { monthDays: 30, maxHitRateBp: 9_000, assumedHitRateBp: 5_000 },
  allowPreviewTargets: false,
  committedCapacity: {
    discountBp: 2_000,
    eligibleProviders: [
      "openai",
      "anthropic",
      "google",
      "mistral",
      "deepseek",
      "open_weight",
    ],
    includePreview: false,
    applyToBatchTraffic: false,
  },
};

export function makeConfig(
  asOf: string,
  overrides: Partial<Omit<EngineConfig, "asOf">> = {},
): EngineConfig {
  const config: EngineConfig = { ...DEFAULTS, ...overrides, asOf };
  validateConfig(config);
  return config;
}

export function validateConfig(config: EngineConfig): void {
  if (!isIsoDate(config.asOf)) {
    throw new Error(`asOf must be YYYY-MM-DD, got "${config.asOf}"`);
  }
  const { routing, caching, committedCapacity } = config;
  const sum = routing.targetWeightsBp.reduce((a, b) => a + b, 0);
  if (sum !== BP) {
    throw new Error(`Routing target weights must sum to ${BP} bp, got ${sum}`);
  }
  if (routing.targetWeightsBp.length !== routing.maxTargets) {
    throw new Error("Provide exactly one routing weight per allowed target");
  }
  for (const bp of [
    caching.maxHitRateBp,
    caching.assumedHitRateBp,
    committedCapacity.discountBp,
  ]) {
    if (!Number.isInteger(bp) || bp < 0 || bp > BP) {
      throw new Error("Basis-point settings must be integers in 0..10000");
    }
  }
  for (const taskShares of Object.values(routing.easyShareBp)) {
    for (const bp of Object.values(taskShares)) {
      if (!Number.isInteger(bp) || bp < 0 || bp > BP) {
        throw new Error("Easy-share settings must be integers in 0..10000");
      }
    }
  }
}
