/**
 * Hard daily cap on LLM spend. Before each call we reserve its WORST-CASE
 * cost (every input byte as a token, every allowed output token) against a
 * global per-UTC-day budget; if the reservation does not fit, no call is made.
 * Actual spend is therefore always <= reserved <= budget. Budget is clamped
 * to the assignment's $5/day ceiling no matter what the environment says.
 */
import { envValue } from "@/lib/env";
import { getModelPricing } from "@/lib/pricing/data";
import { tokenCost, usd } from "@/lib/pricing/money";
import { resolveSheet } from "@/lib/pricing/resolve";
import { dayBucket, type QuotaStore } from "./quota";

export const MAX_DAILY_BUDGET_USD = 5;
/** Used when the model has no official price: the most expensive rates we list. */
const FALLBACK_INPUT = usd("8");
const FALLBACK_OUTPUT = usd("40");

export function dailyBudgetMicro(): number {
  const raw = Number(envValue("LLM_DAILY_BUDGET_USD") ?? MAX_DAILY_BUDGET_USD);
  const usdValue =
    Number.isFinite(raw) && raw > 0
      ? Math.min(raw, MAX_DAILY_BUDGET_USD)
      : MAX_DAILY_BUDGET_USD;
  return Math.floor(usdValue * 1_000_000);
}

/** Worst-case micro-dollar cost of one call. A token is never shorter than a byte. */
export function worstCaseCostMicro(input: {
  modelId: string;
  inputBytes: number;
  maxOutputTokens: number;
  asOf: string;
}): number {
  const pricing = getModelPricing(input.modelId);
  const resolved = pricing
    ? resolveSheet(pricing, input.asOf, input.inputBytes)
    : null;
  const rate =
    resolved && resolved.ok
      ? resolved.sheet.standard
      : { input: FALLBACK_INPUT, output: FALLBACK_OUTPUT };
  const cost =
    tokenCost(BigInt(input.inputBytes), rate.input) +
    tokenCost(BigInt(input.maxOutputTokens), rate.output);
  // Never below one micro-dollar so a call can't be free.
  return Number(cost > 0n ? cost : 1n);
}

/** True if the reservation fit under today's budget. Throws if the store fails. */
export async function reserveLlmSpend(
  store: QuotaStore,
  costMicro: number,
  now: number = Date.now(),
): Promise<boolean> {
  return store.consume(
    "llm_spend_micro",
    dayBucket(now),
    dailyBudgetMicro(),
    costMicro,
  );
}
