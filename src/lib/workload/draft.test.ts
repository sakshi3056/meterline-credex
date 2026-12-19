import { describe, expect, it } from "vitest";
import {
  createEmptyLine,
  isPristine,
  parseNumericInput,
  validateDraftLines,
  type DraftLine,
} from "./draft";
import { applyFieldChange } from "./edit";

function filled(overrides: Partial<DraftLine> = {}): DraftLine {
  return {
    ...createEmptyLine("l1"),
    provider: "openai",
    modelId: "gpt-6.2-sol",
    requestsPerMonth: "40,000",
    avgInputTokens: "1500",
    avgOutputTokens: " 400 ",
    taskType: "chat",
    quality: "good_enough",
    ...overrides,
  };
}

describe("parseNumericInput", () => {
  it("handles separators, blanks and junk", () => {
    expect(parseNumericInput("1,200")).toBe(1200);
    expect(parseNumericInput(" 2 500 ")).toBe(2500);
    expect(parseNumericInput("")).toBeUndefined();
    expect(parseNumericInput("12abc")).toBeNaN();
  });
});

describe("validateDraftLines", () => {
  it("converts valid string drafts to typed lines", () => {
    const result = validateDraftLines([filled()]);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.lines[0]).toMatchObject({
        requestsPerMonth: 40000,
        avgOutputTokens: 400,
        repeatedPrefixPct: 0,
      });
    }
  });

  it("flags every missing field on an empty line", () => {
    const result = validateDraftLines([createEmptyLine("e")]);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      const errors = result.errors["e"];
      expect(Object.keys(errors ?? {}).sort()).toEqual(
        [
          "avgInputTokens",
          "avgOutputTokens",
          "modelId",
          "provider",
          "quality",
          "requestsPerMonth",
          "taskType",
        ].sort(),
      );
      expect(result.errorCount).toBe(7);
    }
  });

  it("reports errors per line and keeps valid lines out of the error map", () => {
    const result = validateDraftLines([
      filled(),
      filled({ id: "bad", requestsPerMonth: "abc" }),
    ]);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors["l1"]).toBeUndefined();
      expect(result.errors["bad"]?.requestsPerMonth).toBe("Enter a number");
    }
  });

  it("rejects out-of-range percentages typed as text", () => {
    const result = validateDraftLines([filled({ batchablePct: "150" })]);
    expect(result.ok).toBe(false);
  });
});

describe("applyFieldChange", () => {
  it("clears the AI mark of the edited field only", () => {
    const line = filled({
      marks: { avgInputTokens: "inferred", avgOutputTokens: "inferred" },
    });
    const next = applyFieldChange(line, "avgInputTokens", "2000");
    expect(next.avgInputTokens).toBe("2000");
    expect(next.marks).toEqual({ avgOutputTokens: "inferred" });
  });

  it("drops a model that does not belong to the newly chosen provider", () => {
    const line = filled({ marks: { modelId: "inferred" } });
    const next = applyFieldChange(line, "provider", "anthropic");
    expect(next.provider).toBe("anthropic");
    expect(next.modelId).toBe("");
    expect(next.marks.modelId).toBeUndefined();
  });

  it("keeps the model when the provider is unchanged", () => {
    const next = applyFieldChange(filled(), "provider", "openai");
    expect(next.modelId).toBe("gpt-6.2-sol");
  });

  it("edits the label without touching marks", () => {
    const line = filled({ marks: { taskType: "inferred" } });
    expect(applyFieldChange(line, "label", "Bot").marks).toEqual({
      taskType: "inferred",
    });
  });
});

describe("isPristine", () => {
  it("is true only for one untouched empty line", () => {
    expect(isPristine([createEmptyLine("a")])).toBe(true);
    expect(isPristine([{ ...createEmptyLine("a"), label: "x" }])).toBe(false);
    expect(isPristine([createEmptyLine("a"), createEmptyLine("b")])).toBe(
      false,
    );
  });
});
