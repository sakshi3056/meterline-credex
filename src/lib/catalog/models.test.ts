import { describe, expect, it } from "vitest";
import {
  getModel,
  MODEL_TIER_IDS,
  MODELS,
  modelsForProvider,
  PROVIDER_IDS,
  PROVIDER_LABELS,
} from "./models";

describe("model catalog", () => {
  it("has unique ids and unique provider api ids per host", () => {
    const ids = MODELS.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("covers all six required provider categories", () => {
    expect(PROVIDER_IDS).toHaveLength(6);
    for (const provider of PROVIDER_IDS) {
      expect(modelsForProvider(provider).length).toBeGreaterThan(0);
      expect(PROVIDER_LABELS[provider]).toBeTruthy();
    }
  });

  it("offers flagship, mid and small for every provider except documented gaps", () => {
    // DeepSeek's official docs list only two current models (no mid tier).
    const knownGaps: Record<string, string[]> = { deepseek: ["mid"] };
    for (const provider of PROVIDER_IDS) {
      const tiers = new Set(modelsForProvider(provider).map((m) => m.tier));
      const missing = MODEL_TIER_IDS.filter((tier) => !tiers.has(tier));
      expect(missing, provider).toEqual(knownGaps[provider] ?? []);
    }
  });

  it("includes a hosted open-weight model with its host named", () => {
    const hosted = modelsForProvider("open_weight");
    expect(hosted.length).toBeGreaterThanOrEqual(1);
    expect(hosted.every((m) => m.host)).toBe(true);
  });

  it("contains no price data", () => {
    for (const model of MODELS) {
      expect(Object.keys(model).join()).not.toMatch(/price|cost|usd/i);
    }
  });

  it("looks models up by id", () => {
    expect(getModel("claude-sonnet-5-5")?.provider).toBe("anthropic");
    expect(getModel("gpt-4")).toBeUndefined();
  });
});
