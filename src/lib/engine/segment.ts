import { getModel } from "@/lib/catalog/models";
import { getModelPricing } from "@/lib/pricing/data";
import { divRoundHalfUp, tokenCost } from "@/lib/pricing/money";
import { resolveSheet } from "@/lib/pricing/resolve";
import type {
  CacheSpec,
  ModelPricing,
  PriceSheet,
  RateCard,
} from "@/lib/pricing/types";
import type { WorkloadLine } from "@/lib/schemas/workload";
import { BP, type EngineConfig } from "./config";
import type { SegmentEval, SegmentMode, UnpricedReason } from "./types";

type Profile = Pick<
  WorkloadLine,
  "avgInputTokens" | "avgOutputTokens" | "repeatedPrefixPct"
>;

/** Standard cost of `requests` on a rate card, no levers. Rounded per component. */
export function baseCost(
  rate: RateCard,
  requests: bigint,
  profile: Profile,
): bigint {
  return (
    tokenCost(requests * BigInt(profile.avgInputTokens), rate.input) +
    tokenCost(requests * BigInt(profile.avgOutputTokens), rate.output)
  );
}

type CacheOutcome =
  | { ok: true; cost: bigint; reads: bigint; writes: bigint }
  | { ok: false; reason: string };

/**
 * Cost with prompt caching on one rate card. Cached reads, cache writes and
 * ordinary input are priced separately; output is never cached.
 *
 * Hit/write counts: with a published TTL, assume evenly spread traffic, one
 * cache write per TTL window and reads for the rest, capped at maxHitRate.
 * Without a published TTL, assume `assumedHitRate` reads and no writes.
 * Caching is skipped whenever a requirement cannot be met.
 */
export function cachedCost(
  rate: RateCard,
  spec: CacheSpec,
  requests: bigint,
  profile: Profile,
  cfg: EngineConfig,
): CacheOutcome {
  if (spec.status === "unsupported") {
    return { ok: false, reason: "caching is not offered for this model" };
  }
  if (spec.status === "requirements_unverified") {
    return {
      ok: false,
      reason:
        "caching requirements (minimum prefix) are not confirmed on the provider's docs",
    };
  }
  const prefixBp = Math.round(profile.repeatedPrefixPct * 100);
  if (prefixBp === 0) return { ok: false, reason: "no repeated prefix" };
  const prefixTokens = Math.floor((profile.avgInputTokens * prefixBp) / BP);
  const minimum = spec.minPrefixTokens ?? 1;
  if (prefixTokens < minimum) {
    return {
      ok: false,
      reason: `repeated prefix (${prefixTokens} tokens) is below the ${minimum}-token minimum`,
    };
  }
  if (rate.cacheRead === null) {
    return { ok: false, reason: "cached-input price is not published" };
  }
  if (rate.cacheWrite === null) {
    return { ok: false, reason: "cache-write price is not published" };
  }

  let reads: bigint;
  let writes: bigint;
  if (spec.ttlMinutes !== null) {
    const windows = BigInt(
      Math.floor((cfg.caching.monthDays * 24 * 60) / spec.ttlMinutes),
    );
    if (requests < 2n * windows) {
      return {
        ok: false,
        reason: `fewer than 2 requests per ${spec.ttlMinutes}-minute cache window, so the cache would expire between uses`,
      };
    }
    const cap = (requests * BigInt(cfg.caching.maxHitRateBp)) / BigInt(BP);
    const uncapped = requests - windows;
    reads = uncapped < cap ? uncapped : cap;
    writes = requests - reads;
  } else {
    if (rate.cacheWrite !== "same_as_input") {
      return {
        ok: false,
        reason: "cannot derive cache writes without a published TTL",
      };
    }
    reads = (requests * BigInt(cfg.caching.assumedHitRateBp)) / BigInt(BP);
    writes = 0n;
  }

  const perRequestPrefix = BigInt(prefixTokens);
  const readTokens = reads * perRequestPrefix;
  const writeTokens = writes * perRequestPrefix;
  const totalInput = requests * BigInt(profile.avgInputTokens);
  const writeRate =
    rate.cacheWrite === "same_as_input" ? rate.input : rate.cacheWrite;
  const cost =
    tokenCost(totalInput - readTokens - writeTokens, rate.input) +
    tokenCost(readTokens, rate.cacheRead) +
    tokenCost(writeTokens, writeRate) +
    tokenCost(requests * BigInt(profile.avgOutputTokens), rate.output);
  return { ok: true, cost, reads, writes };
}

export interface ModelBlockInput {
  readonly line: WorkloadLine;
  readonly modelId: string;
  /** All requests routed to this model. */
  readonly requests: number;
  /** How many of those may wait up to 24h. */
  readonly batchRequests: number;
  readonly cfg: EngineConfig;
}

export type ModelBlock =
  | { readonly ok: true; readonly segments: SegmentEval[] }
  | { readonly ok: false; readonly reason: UnpricedReason };

function qualifiesForCapacity(
  pricing: ModelPricing,
  modelId: string,
  mode: SegmentMode,
  cfg: EngineConfig,
): { qualifies: boolean; why: string } {
  const cc = cfg.committedCapacity;
  const model = getModel(modelId);
  if (!model || !cc.eligibleProviders.includes(model.provider)) {
    return { qualifies: false, why: "provider not covered by the offer" };
  }
  if (pricing.status === "preview" && !cc.includePreview) {
    return { qualifies: false, why: "preview model excluded from the offer" };
  }
  if (pricing.status !== "current" && pricing.status !== "preview") {
    return { qualifies: false, why: `${pricing.status} model excluded` };
  }
  if (mode === "batch" && !cc.applyToBatchTraffic) {
    return {
      qualifies: false,
      why: "batch traffic already carries a provider discount",
    };
  }
  return { qualifies: true, why: "" };
}

/**
 * Price one model's share of a line, split into realtime and batch segments.
 * Step costs per segment:
 *   c0 standard list price, c1 after caching, c2 after batch, c3 after the
 *   Meterline committed-capacity discount. Each step only ever lowers cost.
 */
export function evaluateModelBlock(input: ModelBlockInput): ModelBlock {
  const { line, modelId, requests, batchRequests, cfg } = input;
  const pricing = getModelPricing(modelId);
  if (!pricing) return { ok: false, reason: "no_official_price" };
  const resolved = resolveSheet(pricing, cfg.asOf, line.avgInputTokens);
  if (!resolved.ok) return { ok: false, reason: resolved.reason };
  const sheet: PriceSheet = resolved.sheet;

  // Standard cost for the whole block is rounded once; the batch segment takes
  // the remainder so the block's c0 equals the plain formula exactly.
  const blockC0 = baseCost(sheet.standard, BigInt(requests), line);
  const realtimeRequests = requests - batchRequests;
  const realtimeC0 =
    realtimeRequests === 0
      ? 0n
      : batchRequests === 0
        ? blockC0
        : baseCost(sheet.standard, BigInt(realtimeRequests), line);

  const parts: Array<{ mode: SegmentMode; requests: number; c0: bigint }> = [];
  if (realtimeRequests > 0) {
    parts.push({
      mode: "realtime",
      requests: realtimeRequests,
      c0: realtimeC0,
    });
  }
  if (batchRequests > 0) {
    parts.push({
      mode: "batch",
      requests: batchRequests,
      c0: blockC0 - realtimeC0,
    });
  }

  const segments = parts.map((part): SegmentEval => {
    const n = BigInt(part.requests);
    const isBatch = part.mode === "batch";
    let c1 = part.c0;
    let cachingApplied = false;
    let cacheNote: string;

    if (isBatch && pricing.cache.batchStacking !== "explicit_prices") {
      cacheNote =
        pricing.cache.batchStacking === "no"
          ? "provider says caching and batch discounts do not stack"
          : "provider docs do not say caching combines with batch, so it is not assumed";
    } else {
      const outcome = cachedCost(sheet.standard, pricing.cache, n, line, cfg);
      if (!outcome.ok) cacheNote = outcome.reason;
      else if (outcome.cost >= part.c0) {
        cacheNote = "cache read/write mix saves nothing at this volume";
      } else {
        c1 = outcome.cost;
        cachingApplied = true;
        cacheNote = `${outcome.reads} cache reads and ${outcome.writes} cache writes of the repeated prefix`;
      }
    }

    let c2 = c1;
    let batchApplied = false;
    let batchNote = isBatch ? "" : "realtime traffic";
    if (isBatch) {
      if (sheet.batch === null) {
        batchNote = "official batch price is not published";
      } else {
        let batchPrice = baseCost(sheet.batch, n, line);
        if (cachingApplied) {
          const stacked = cachedCost(sheet.batch, pricing.cache, n, line, cfg);
          if (stacked.ok && stacked.cost < batchPrice)
            batchPrice = stacked.cost;
        }
        if (batchPrice < c1) {
          c2 = batchPrice;
          batchApplied = true;
          batchNote = "priced at the provider's published batch rates";
        } else {
          batchNote = "batch rates are not cheaper than the cached price";
        }
      }
    }

    const capacity = qualifiesForCapacity(pricing, modelId, part.mode, cfg);
    const discount = capacity.qualifies
      ? divRoundHalfUp(
          c2 * BigInt(cfg.committedCapacity.discountBp),
          BigInt(BP),
        )
      : 0n;

    return {
      modelId,
      mode: part.mode,
      requests: part.requests,
      c0: part.c0,
      c1,
      c2,
      c3: c2 - discount,
      cachingApplied,
      cacheNote,
      batchApplied,
      batchNote,
      capacityQualifies: capacity.qualifies,
      capacityNote: capacity.qualifies ? "qualifies" : capacity.why,
      capacityDiscount: discount,
    };
  });

  return { ok: true, segments };
}
