import type { ModelTier } from "@/lib/catalog/models";
import type { PriceStatus } from "@/lib/pricing/types";

export type SegmentMode = "realtime" | "batch";

export type UnpricedReason =
  "no_official_price" | "no_price_for_date" | "prompt_exceeds_published_tiers";

/** One block of requests on one model in one mode, priced step by step. */
export interface SegmentEval {
  readonly modelId: string;
  readonly mode: SegmentMode;
  readonly requests: number;
  /** Standard list price, no levers. */
  readonly c0: bigint;
  /** After prompt caching. */
  readonly c1: bigint;
  /** After batch pricing. */
  readonly c2: bigint;
  /** After the assumed Meterline committed-capacity discount. */
  readonly c3: bigint;
  readonly cachingApplied: boolean;
  readonly cacheNote: string;
  readonly batchApplied: boolean;
  readonly batchNote: string;
  readonly capacityQualifies: boolean;
  readonly capacityNote: string;
  readonly capacityDiscount: bigint;
}

export type PlanKind = "stay" | "downgrade" | "routing";

export interface PlanAllocation {
  readonly modelId: string;
  /** Share of the line's requests in basis points; allocations sum to 10,000. */
  readonly bp: number;
}

export type LeverId =
  "downgrade" | "routing" | "caching" | "batch" | "committed_capacity";

export const LEVER_ORDER: readonly LeverId[] = [
  "downgrade",
  "routing",
  "caching",
  "batch",
  "committed_capacity",
];

export interface LeverResult {
  readonly id: LeverId;
  readonly status: "applied" | "skipped";
  /** Why it applied, or why it was skipped. */
  readonly reason: string;
  /** Spend entering this step: the previous step's `after`. */
  readonly before: bigint;
  readonly after: bigint;
  /** before − after. Sums across levers to baseline − final, exactly. */
  readonly saving: bigint;
  /** True only for the Meterline offer, which is not provider pricing. */
  readonly assumedMeterlineOffer: boolean;
}

export interface PlanOption {
  readonly kind: PlanKind;
  readonly allocations: readonly PlanAllocation[];
  readonly finalCost: bigint;
  readonly saving: bigint;
  readonly tradeoffs: readonly string[];
}

export interface LineInputsEcho {
  readonly taskType: string;
  readonly quality: string;
  readonly minTierForMove: ModelTier;
  readonly easyShareBp: number;
}

export interface PricedLineResult {
  readonly status: "priced";
  readonly lineId: string;
  readonly label: string;
  readonly baseline: bigint;
  readonly final: bigint;
  readonly savings: bigint;
  readonly savingsBp: number;
  readonly plan: PlanOption;
  readonly levers: readonly LeverResult[];
  readonly segments: readonly SegmentEval[];
  /** Top options (always includes the chosen plan), best first. */
  readonly options: readonly PlanOption[];
  readonly currentModelStatus: PriceStatus;
  readonly inputs: LineInputsEcho;
}

export interface UnpricedLineResult {
  readonly status: "unpriced";
  readonly lineId: string;
  readonly label: string;
  readonly reason: UnpricedReason;
  readonly message: string;
}

export type LineResult = PricedLineResult | UnpricedLineResult;

export interface LeverTotal {
  readonly id: LeverId;
  readonly saving: bigint;
  readonly assumedMeterlineOffer: boolean;
}

export interface WorkloadResult {
  readonly asOf: string;
  readonly lines: readonly LineResult[];
  readonly unpricedLines: number;
  readonly baseline: bigint;
  readonly final: bigint;
  readonly monthlySavings: bigint;
  readonly annualSavings: bigint;
  readonly savingsBp: number;
  readonly levers: readonly LeverTotal[];
  /** Savings from provider-priced levers vs the assumed Meterline offer. */
  readonly providerPricedSavings: bigint;
  readonly meterlineAssumedSavings: bigint;
}
