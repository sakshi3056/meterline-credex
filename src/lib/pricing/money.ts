/**
 * Money is integer micro-dollars (1 USD = 1,000,000). Prices are integer
 * micro-dollars per 1M tokens, so tokens × price ÷ 1e6 is exact until the
 * single rounding step. Rounding rule everywhere: round half up, applied once
 * per cost component. No floating-point arithmetic touches money.
 */

const MICRO = 1_000_000n;

/** Parse a decimal USD string ("0.0625") into micro-dollars (62500n). */
export function usd(decimal: string): bigint {
  const match = /^(\d+)(?:\.(\d{1,6}))?$/.exec(decimal);
  if (!match) throw new Error(`Invalid USD amount: "${decimal}"`);
  const whole = BigInt(match[1] ?? "0");
  const fraction = BigInt((match[2] ?? "").padEnd(6, "0"));
  return whole * MICRO + fraction;
}

/** Integer division rounding half up. Only defined for n >= 0, d > 0. */
export function divRoundHalfUp(n: bigint, d: bigint): bigint {
  if (d <= 0n) throw new RangeError("Divisor must be positive");
  if (n < 0n) throw new RangeError("Value must not be negative");
  return (2n * n + d) / (2n * d);
}

/** Cost in micro-dollars of `tokens` at `pricePerMillion` micro-dollars/1M. */
export function tokenCost(tokens: bigint, pricePerMillion: bigint): bigint {
  return divRoundHalfUp(tokens * pricePerMillion, MICRO);
}

/** Exact decimal string for micro-dollars, at least 2 decimals, e.g. "0.0625". */
export function formatMicro(micro: bigint): string {
  const negative = micro < 0n;
  const abs = negative ? -micro : micro;
  const whole = abs / MICRO;
  let fraction = (abs % MICRO).toString().padStart(6, "0");
  fraction = fraction.replace(/0+$/, "").padEnd(2, "0");
  return `${negative ? "-" : ""}${whole}.${fraction}`;
}

/** Lossy conversion for display/charts only. Never feed this back into math. */
export function microToNumber(micro: bigint): number {
  return Number(micro) / 1_000_000;
}
