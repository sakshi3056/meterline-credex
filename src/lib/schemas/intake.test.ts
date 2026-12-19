import { describe, expect, it } from "vitest";
import { extraction, extractedLine } from "@/test/fixtures";
import {
  extractionJsonSchema,
  extractionSchema,
  intakeRequestSchema,
  intakeResponseSchema,
  normalizeExtraction,
} from "./intake";

describe("intakeRequestSchema", () => {
  it("trims and accepts a normal description", () => {
    const parsed = intakeRequestSchema.parse({
      description: "  40k chats a month on GPT  ",
    });
    expect(parsed.description).toBe("40k chats a month on GPT");
  });

  it("rejects missing, short, long and non-string input", () => {
    expect(intakeRequestSchema.safeParse({}).success).toBe(false);
    expect(
      intakeRequestSchema.safeParse({ description: "short" }).success,
    ).toBe(false);
    expect(
      intakeRequestSchema.safeParse({ description: "x".repeat(2001) }).success,
    ).toBe(false);
    expect(intakeRequestSchema.safeParse({ description: 42 }).success).toBe(
      false,
    );
  });
});

describe("extractionSchema (LLM output validation)", () => {
  it("accepts well-formed output with nulls for unknowns", () => {
    const output = extraction({
      lines: [
        extractedLine({
          requestsPerMonth: null,
          modelId: null,
          provider: null,
        }),
      ],
    });
    expect(extractionSchema.safeParse(output).success).toBe(true);
  });

  it("rejects invalid enums, wrong types, missing keys and unknown inferred fields", () => {
    const bad = [
      {
        ...extraction(),
        lines: [extractedLine({ taskType: "poetry" as never })],
      },
      {
        ...extraction(),
        lines: [extractedLine({ requestsPerMonth: "40k" as never })],
      },
      {
        ...extraction(),
        lines: [extractedLine({ inferredFields: ["price" as never] })],
      },
      { lines: [extractedLine()] }, // notes missing
      { notes: "", lines: "none" },
    ];
    for (const output of bad)
      expect(
        extractionSchema.safeParse(output).success,
        JSON.stringify(output),
      ).toBe(false);
  });

  it("rejects more than 10 lines", () => {
    const many = Array.from({ length: 11 }, () => extractedLine());
    expect(extractionSchema.safeParse({ notes: "", lines: many }).success).toBe(
      false,
    );
  });
});

describe("normalizeExtraction", () => {
  it("nulls unknown model ids and lets a known model decide the provider", () => {
    const result = normalizeExtraction(
      extraction({
        lines: [
          extractedLine({ modelId: "gpt-4", provider: "openai" }),
          extractedLine({ modelId: "claude-haiku-5-5", provider: "openai" }),
        ],
      }),
    );
    expect(result.lines[0]?.modelId).toBeNull();
    expect(result.lines[0]?.provider).toBe("openai");
    expect(result.lines[1]).toMatchObject({
      modelId: "claude-haiku-5-5",
      provider: "anthropic",
    });
  });

  it("trims and caps text, and de-duplicates inferred fields", () => {
    const result = normalizeExtraction({
      notes: "n".repeat(900),
      lines: [
        extractedLine({
          label: `  ${"L".repeat(200)}  `,
          inferredFields: ["taskType", "taskType"],
        }),
      ],
    });
    expect(result.notes).toHaveLength(500);
    expect(result.lines[0]?.label).toHaveLength(80);
    expect(result.lines[0]?.inferredFields).toEqual(["taskType"]);
  });
});

describe("extractionJsonSchema (OpenAI strict mode compatibility)", () => {
  type Node = Record<string, unknown>;

  function walk(node: unknown, visit: (n: Node) => void): void {
    if (Array.isArray(node)) return node.forEach((child) => walk(child, visit));
    if (node && typeof node === "object") {
      visit(node as Node);
      Object.values(node).forEach((child) => walk(child, visit));
    }
  }

  it("has no $schema key and forbids extra properties on every object", () => {
    const schema = extractionJsonSchema();
    expect(schema).not.toHaveProperty("$schema");
    let objects = 0;
    walk(schema, (node) => {
      if (node.type === "object") {
        objects += 1;
        expect(node.additionalProperties).toBe(false);
      }
    });
    expect(objects).toBeGreaterThanOrEqual(2);
  });

  it("marks every property as required", () => {
    walk(extractionJsonSchema(), (node) => {
      if (node.type === "object" && node.properties) {
        expect([...(node.required as string[])].sort()).toEqual(
          Object.keys(node.properties as Node).sort(),
        );
      }
    });
  });
});

describe("intakeResponseSchema (client-side re-validation)", () => {
  it("accepts success and failure shapes", () => {
    expect(
      intakeResponseSchema.safeParse({
        ok: true,
        lines: [extractedLine()],
        notes: "",
      }).success,
    ).toBe(true);
    expect(
      intakeResponseSchema.safeParse({
        ok: false,
        reason: "timeout",
        message: "x",
      }).success,
    ).toBe(true);
  });

  it("rejects empty success, unknown reasons and junk", () => {
    expect(
      intakeResponseSchema.safeParse({ ok: true, lines: [], notes: "" })
        .success,
    ).toBe(false);
    expect(
      intakeResponseSchema.safeParse({
        ok: false,
        reason: "boom",
        message: "x",
      }).success,
    ).toBe(false);
    expect(intakeResponseSchema.safeParse("<html>").success).toBe(false);
  });
});
