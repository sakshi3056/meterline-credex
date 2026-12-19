import type { AlternativeView, LineView } from "./view-model";

/**
 * Display-only filters for stored snapshots. They accept untrusted shapes
 * (null entries, `{}`, non-string fields, whitespace-only strings) and keep
 * only entries with real content. No cost math happens here.
 */
export const text = (s: unknown): string =>
  typeof s === "string" ? s.replace(/\s+/g, " ").trim() : "";

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

export interface VisibleModel {
  name: string;
  sharePct: string;
  tier: string;
  inputPer1M: string;
  outputPer1M: string;
}
export interface VisibleAlternative {
  rank: number;
  title: string;
  isRecommended: boolean;
  models: VisibleModel[];
  finalCost: string;
  saving: string;
  tradeoffs: string[];
}
export interface VisibleLever {
  label: string;
  saving: string;
  applied: boolean;
  reason: string;
}

function visibleModel(raw: unknown): VisibleModel | null {
  if (!isObj(raw)) return null;
  const name = text(raw.name);
  if (!name) return null;
  return {
    name,
    sharePct: text(raw.sharePct),
    tier: text(raw.tier),
    inputPer1M: text(raw.inputPer1M),
    outputPer1M: text(raw.outputPer1M),
  };
}

export function visibleAlternatives(
  alternatives: readonly unknown[] | undefined | null,
): VisibleAlternative[] {
  const out: VisibleAlternative[] = [];
  for (const raw of Array.isArray(alternatives) ? alternatives : []) {
    if (!isObj(raw)) continue;
    const title = text(raw.title);
    const finalCost = text(raw.finalCost);
    const models = (Array.isArray(raw.models) ? raw.models : [])
      .map(visibleModel)
      .filter((m): m is VisibleModel => m !== null);
    if (!title || !finalCost || models.length === 0) continue;
    out.push({
      rank: out.length + 1,
      title,
      isRecommended: raw.isRecommended === true,
      models,
      finalCost,
      saving: text(raw.saving),
      tradeoffs: (Array.isArray(raw.tradeoffs) ? raw.tradeoffs : [])
        .map(text)
        .filter(Boolean),
    });
  }
  return out;
}

export function visibleLevers(
  levers: LineView["levers"] | readonly unknown[] | undefined | null,
): VisibleLever[] {
  const out: VisibleLever[] = [];
  for (const raw of Array.isArray(levers) ? levers : []) {
    if (!isObj(raw)) continue;
    const label = text(raw.label);
    if (!label) continue;
    out.push({
      label,
      saving: text(raw.saving),
      applied: raw.applied === true,
      reason: text(raw.reason),
    });
  }
  return out;
}

export function visibleStrings(
  items: readonly unknown[] | undefined,
): string[] {
  return (Array.isArray(items) ? items : []).map(text).filter(Boolean);
}

/** Model line as separate, explicitly spaced parts (never run together). */
export function modelParts(m: VisibleModel): string[] {
  const parts = [m.name];
  if (m.sharePct) parts.push(`${m.sharePct} of requests`);
  if (m.tier) parts.push(m.tier);
  const price = [
    m.inputPer1M ? `${m.inputPer1M} in` : "",
    m.outputPer1M ? `${m.outputPer1M} out` : "",
  ].filter(Boolean);
  if (price.length) parts.push(`${price.join(" / ")} per 1M tokens`);
  return parts;
}

export type { AlternativeView };
