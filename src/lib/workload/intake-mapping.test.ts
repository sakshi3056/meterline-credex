import { describe, expect, it } from "vitest";
import { extractedLine } from "@/test/fixtures";
import { createEmptyLine } from "./draft";
import { applyExtraction, extractedToDraft } from "./intake-mapping";
import { createDefaultState } from "./persistence";

describe("extractedToDraft (inferred-value markers)", () => {
  it("leaves values the user stated unmarked", () => {
    const draft = extractedToDraft(extractedLine({ inferredFields: [] }));
    expect(draft.marks).toEqual({});
    expect(draft).toMatchObject({
      provider: "openai",
      modelId: "gpt-6.3-astra",
      requestsPerMonth: "40000",
    });
  });

  it("marks AI estimates as inferred, including the provider when the model is inferred", () => {
    const draft = extractedToDraft(
      extractedLine({
        inferredFields: ["modelId", "avgInputTokens", "quality"],
      }),
    );
    expect(draft.marks).toEqual({
      modelId: "inferred",
      provider: "inferred",
      avgInputTokens: "inferred",
      quality: "inferred",
    });
  });

  it("marks values the AI could not find as missing and leaves them empty", () => {
    const draft = extractedToDraft(
      extractedLine({
        requestsPerMonth: null,
        modelId: null,
        provider: null,
        taskType: null,
      }),
    );
    expect(draft.requestsPerMonth).toBe("");
    expect(draft.modelId).toBe("");
    expect(draft.marks).toMatchObject({
      requestsPerMonth: "missing",
      modelId: "missing",
      provider: "missing",
      taskType: "missing",
    });
  });

  it("defaults omitted prefix/batch shares to 0 and marks them inferred", () => {
    const draft = extractedToDraft(
      extractedLine({ repeatedPrefixPct: null, batchablePct: null }),
    );
    expect(draft).toMatchObject({ repeatedPrefixPct: "0", batchablePct: "0" });
    expect(draft.marks).toMatchObject({
      repeatedPrefixPct: "inferred",
      batchablePct: "inferred",
    });
  });

  it("rounds counts and keeps one decimal for percentages", () => {
    const draft = extractedToDraft(
      extractedLine({ requestsPerMonth: 1234.6, repeatedPrefixPct: 33.333 }),
    );
    expect(draft.requestsPerMonth).toBe("1235");
    expect(draft.repeatedPrefixPct).toBe("33.3");
  });

  it("derives the provider from a known model even if the AI disagreed", () => {
    const draft = extractedToDraft(
      extractedLine({ modelId: "claude-haiku-5-5", provider: "openai" }),
    );
    expect(draft.provider).toBe("anthropic");
  });
});

describe("applyExtraction", () => {
  it("replaces an untouched form", () => {
    const result = applyExtraction(createDefaultState(), [
      extractedLine(),
      extractedLine(),
    ]);
    expect(result.state.lines).toHaveLength(2);
    expect(result.added).toBe(2);
    expect(result.truncated).toBe(false);
  });

  it("appends to a form the user has edited, never overwriting it", () => {
    const edited = {
      ...createDefaultState(),
      lines: [{ ...createEmptyLine("mine"), label: "Mine" }],
    };
    const result = applyExtraction(edited, [extractedLine()]);
    expect(result.state.lines).toHaveLength(2);
    expect(result.state.lines[0]?.label).toBe("Mine");
  });

  it("caps at 10 lines and reports truncation", () => {
    const full = {
      ...createDefaultState(),
      lines: Array.from({ length: 9 }, (_, i) => ({
        ...createEmptyLine(`l${i}`),
        label: "x",
      })),
    };
    const result = applyExtraction(full, [
      extractedLine(),
      extractedLine(),
      extractedLine(),
    ]);
    expect(result.state.lines).toHaveLength(10);
    expect(result.added).toBe(1);
    expect(result.truncated).toBe(true);
  });
});
