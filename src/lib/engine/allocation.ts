import { BP } from "./config";

/**
 * Split `total` whole units by basis-point weights using largest remainder,
 * so the parts sum EXACTLY to `total`. Ties go to the lower index.
 */
export function allocate(
  total: number,
  weightsBp: readonly number[],
): number[] {
  const sum = weightsBp.reduce((a, b) => a + b, 0);
  if (sum !== BP) throw new Error(`Weights must sum to ${BP} bp, got ${sum}`);
  if (!Number.isSafeInteger(total) || total < 0) {
    throw new RangeError("total must be a non-negative safe integer");
  }
  const parts = weightsBp.map((w) => Math.floor((total * w) / BP));
  const remainders = weightsBp.map((w, i) => ({
    index: i,
    rem: total * w - (parts[i] ?? 0) * BP,
  }));
  let leftover = total - parts.reduce((a, b) => a + b, 0);
  remainders.sort((a, b) => b.rem - a.rem || a.index - b.index);
  for (const { index } of remainders) {
    if (leftover === 0) break;
    parts[index] = (parts[index] ?? 0) + 1;
    leftover -= 1;
  }
  return parts;
}

export function pctToBp(pct: number): number {
  return Math.round(pct * 100);
}
