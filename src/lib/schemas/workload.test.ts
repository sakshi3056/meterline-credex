import { describe, expect, it } from "vitest";
import { LIMITS, workloadLineSchema, workloadSchema } from "./workload";

const valid = {
  id: "a",
  label: "Support bot",
  provider: "anthropic",
  modelId: "claude-sonnet-5-5",
  requestsPerMonth: 40_000,
  avgInputTokens: 1_500,
  avgOutputTokens: 400,
  taskType: "chat",
  quality: "good_enough",
  repeatedPrefixPct: 40,
  batchablePct: 0,
};

function firstMessage(input: unknown, path: string): string | undefined {
  const result = workloadLineSchema.safeParse(input);
  if (result.success) return undefined;
  return result.error.issues.find((i) => i.path[0] === path)?.message;
}

describe("workloadLineSchema", () => {
  it("accepts a valid line", () => {
    expect(workloadLineSchema.safeParse(valid).success).toBe(true);
  });

  it("accepts an empty optional label and boundary values", () => {
    const edge = {
      ...valid,
      label: "",
      requestsPerMonth: 1,
      repeatedPrefixPct: 100,
      batchablePct: 0,
    };
    expect(workloadLineSchema.safeParse(edge).success).toBe(true);
  });

  it("rejects missing required numbers with 'Required'", () => {
    expect(
      firstMessage(
        { ...valid, requestsPerMonth: undefined },
        "requestsPerMonth",
      ),
    ).toBe("Required");
  });

  it("rejects NaN, decimals, zero, negatives and over-limit counts", () => {
    expect(
      firstMessage({ ...valid, avgInputTokens: Number.NaN }, "avgInputTokens"),
    ).toBe("Enter a number");
    expect(
      firstMessage({ ...valid, avgInputTokens: 1.5 }, "avgInputTokens"),
    ).toBe("Use a whole number");
    expect(
      firstMessage({ ...valid, avgOutputTokens: 0 }, "avgOutputTokens"),
    ).toBe("Must be at least 1");
    expect(
      firstMessage({ ...valid, requestsPerMonth: -5 }, "requestsPerMonth"),
    ).toBe("Must be at least 1");
    expect(
      firstMessage(
        { ...valid, avgInputTokens: LIMITS.maxInputTokens + 1 },
        "avgInputTokens",
      ),
    ).toMatch(/at most/);
    expect(
      firstMessage(
        { ...valid, requestsPerMonth: LIMITS.maxRequestsPerMonth + 1 },
        "requestsPerMonth",
      ),
    ).toMatch(/at most/);
  });

  it("rejects percentages outside 0-100", () => {
    expect(
      firstMessage({ ...valid, repeatedPrefixPct: 101 }, "repeatedPrefixPct"),
    ).toBe("Must be between 0 and 100");
    expect(firstMessage({ ...valid, batchablePct: -1 }, "batchablePct")).toBe(
      "Must be between 0 and 100",
    );
  });

  it("rejects unknown providers, task types and quality values", () => {
    expect(firstMessage({ ...valid, provider: "acme" }, "provider")).toBe(
      "Select a provider",
    );
    expect(firstMessage({ ...valid, taskType: "poetry" }, "taskType")).toBe(
      "Select a task type",
    );
    expect(firstMessage({ ...valid, quality: "best" }, "quality")).toBe(
      "Select a quality requirement",
    );
  });

  it("rejects unknown models and models from a different provider", () => {
    expect(firstMessage({ ...valid, modelId: "gpt-4" }, "modelId")).toBe(
      "Select a model",
    );
    expect(
      firstMessage({ ...valid, modelId: "gpt-6-luna" }, "modelId"),
    ).toMatch(/does not belong/);
  });

  it("rejects over-long labels", () => {
    expect(firstMessage({ ...valid, label: "x".repeat(81) }, "label")).toMatch(
      /under 80/,
    );
  });
});

describe("workloadSchema", () => {
  it("requires between 1 and 10 lines", () => {
    expect(workloadSchema.safeParse({ lines: [] }).success).toBe(false);
    expect(workloadSchema.safeParse({ lines: [valid] }).success).toBe(true);
    const eleven = Array.from({ length: 11 }, (_, i) => ({
      ...valid,
      id: String(i),
    }));
    expect(workloadSchema.safeParse({ lines: eleven }).success).toBe(false);
  });
});
