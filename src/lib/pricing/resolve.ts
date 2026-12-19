import type { ModelPricing, PriceWindow, SheetResolution } from "./types";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(value: string): boolean {
  return ISO_DATE.test(value);
}

function windowCovers(window: PriceWindow, asOf: string): boolean {
  if (window.effectiveFrom !== null && asOf < window.effectiveFrom) {
    return false;
  }
  if (window.effectiveUntil !== null && asOf > window.effectiveUntil) {
    return false;
  }
  return true;
}

/**
 * Pick the price sheet for a pricing date and per-request prompt size.
 * Pure: the date is an input, never read from a clock. ISO dates compare
 * correctly as strings, which also avoids timezone surprises.
 */
export function resolveSheet(
  pricing: ModelPricing,
  asOf: string,
  promptTokens: number,
): SheetResolution {
  if (!isIsoDate(asOf))
    throw new Error(`asOf must be YYYY-MM-DD, got "${asOf}"`);
  if (pricing.windows.length === 0) {
    return { ok: false, reason: "no_official_price" };
  }
  const window = pricing.windows.find((candidate) =>
    windowCovers(candidate, asOf),
  );
  if (!window) return { ok: false, reason: "no_price_for_date" };
  const sheet = window.sheets.find(
    (candidate) =>
      candidate.maxPromptTokens === null ||
      promptTokens <= candidate.maxPromptTokens,
  );
  if (!sheet) return { ok: false, reason: "prompt_exceeds_published_tiers" };
  return { ok: true, sheet };
}
