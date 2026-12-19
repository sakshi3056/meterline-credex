/**
 * Display-only formatting for BigInt money. Everything is integer arithmetic
 * on micro-dollars, so no precision is lost before the final rounded string.
 */
const MICRO = 1_000_000n;

function group(n: bigint): string {
  return n.toLocaleString("en-US");
}

/** Round-half-up division for non-negative values. */
function divRound(n: bigint, d: bigint): bigint {
  return (2n * n + d) / (2n * d);
}

/**
 * "$1,234.57". Amounts under $1 keep four decimals so small per-token costs
 * never display as "$0.00". Negative values get a leading minus.
 */
export function formatUsd(micro: bigint): string {
  const negative = micro < 0n;
  const abs = negative ? -micro : micro;
  const sign = negative ? "-" : "";
  if (abs !== 0n && abs < MICRO) {
    const tenThousandths = divRound(abs, 100n);
    const whole = tenThousandths / 10_000n;
    const frac = (tenThousandths % 10_000n).toString().padStart(4, "0");
    return `${sign}$${whole}.${frac}`;
  }
  const cents = divRound(abs, 10_000n);
  const frac = (cents % 100n).toString().padStart(2, "0");
  return `${sign}$${group(cents / 100n)}.${frac}`;
}

/** Whole-dollar variant for headline figures: "$1,235". */
export function formatUsdWhole(micro: bigint): string {
  const negative = micro < 0n;
  const abs = negative ? -micro : micro;
  return `${negative ? "-" : ""}$${group(divRound(abs, MICRO))}`;
}

/** Basis points → "12.3%" (one decimal, half up). */
export function formatBp(bp: number): string {
  const negative = bp < 0;
  const tenths = divRound(BigInt(Math.abs(Math.round(bp))), 10n);
  return `${negative ? "-" : ""}${tenths / 10n}.${tenths % 10n}%`;
}

export function formatCount(n: bigint | number): string {
  return (typeof n === "bigint" ? n : BigInt(Math.trunc(n))).toLocaleString(
    "en-US",
  );
}

/** Compact token volume: 1,250,000 → "1.25M", 3,400,000,000 → "3.4B". */
export function formatTokens(n: bigint): string {
  const units: Array<[bigint, string]> = [
    [1_000_000_000n, "B"],
    [1_000_000n, "M"],
    [1_000n, "K"],
  ];
  for (const [size, suffix] of units) {
    if (n >= size) {
      const hundredths = divRound(n * 100n, size);
      const text = `${hundredths / 100n}.${(hundredths % 100n).toString().padStart(2, "0")}`;
      return `${text.replace(/\.?0+$/, "")}${suffix}`;
    }
  }
  return n.toString();
}

/** Bar width in basis points of the largest value. Display only. */
export function shareOfMaxBp(value: bigint, max: bigint): number {
  if (max <= 0n || value <= 0n) return 0;
  return Number((value * 10_000n) / max);
}
