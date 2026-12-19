/**
 * Typed pricing catalog schema. Every value is micro-dollars per 1M tokens
 * (see money.ts). `null` means "not officially published": the engine never
 * fills a null with a guess or another model's price.
 */

export type PriceStatus = "current" | "preview" | "deprecated" | "unverified";

/** Cache-write token price. "same_as_input" = no separate write rate exists. */
export type CacheWritePrice = bigint | "same_as_input" | null;

export interface RateCard {
  readonly input: bigint;
  readonly output: bigint;
  /** Cached-input (cache read / hit) price, or null if not published. */
  readonly cacheRead: bigint | null;
  readonly cacheWrite: CacheWritePrice;
}

export interface PriceSheet {
  /**
   * Inclusive upper bound on per-request prompt tokens this sheet covers.
   * null = no published upper bound. A prompt larger than every sheet's bound
   * is unpriced (never silently priced at a lower tier).
   */
  readonly maxPromptTokens: number | null;
  readonly standard: RateCard;
  /** Official batch (<=24h) rates, or null when batch pricing is unpublished. */
  readonly batch: RateCard | null;
}

export interface PriceWindow {
  /** Inclusive ISO date (YYYY-MM-DD); null = since forever. */
  readonly effectiveFrom: string | null;
  /** Inclusive ISO date; null = until further notice. */
  readonly effectiveUntil: string | null;
  /** Ascending by maxPromptTokens; an unbounded (null) sheet comes last. */
  readonly sheets: readonly PriceSheet[];
}

export interface CacheSpec {
  /**
   * supported: requirements below were read from the provider's docs.
   * requirements_unverified: provider lists a cached price but the minimum
   *   prefix/TTL could not be confirmed, so caching is skipped.
   * unsupported: provider documents no caching for this model.
   */
  readonly status: "supported" | "requirements_unverified" | "unsupported";
  /** Minimum cacheable prefix. null with status "supported" = none published. */
  readonly minPrefixTokens: number | null;
  /** Default cache lifetime in minutes, or null when the provider gives none. */
  readonly ttlMinutes: number | null;
  /**
   * explicit_prices: the batch rate card lists its own cache prices.
   * no: provider says batch and caching discounts do not stack.
   * unknown: provider docs are silent, so we do not stack them.
   */
  readonly batchStacking: "explicit_prices" | "no" | "unknown";
  /** Published restrictions the engine does not model numerically. */
  readonly restrictions: readonly string[];
}

export interface SourceRef {
  readonly label: string;
  readonly url: string;
  /** ISO date the page was checked. */
  readonly checkedAt: string;
}

export interface ModelPricing {
  readonly modelId: string;
  readonly status: PriceStatus;
  readonly currency: "USD";
  /** Empty for unverified models: they cannot be priced. */
  readonly windows: readonly PriceWindow[];
  readonly cache: CacheSpec;
  readonly sources: readonly SourceRef[];
  readonly notes: readonly string[];
}

export type SheetResolution =
  | { readonly ok: true; readonly sheet: PriceSheet }
  | {
      readonly ok: false;
      readonly reason:
        | "no_official_price"
        | "no_price_for_date"
        | "prompt_exceeds_published_tiers";
    };
