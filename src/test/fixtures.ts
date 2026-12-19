import type { ExtractedLine, Extraction } from "@/lib/schemas/intake";

export function extractedLine(
  overrides: Partial<ExtractedLine> = {},
): ExtractedLine {
  return {
    label: "Support bot",
    provider: "openai",
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 40_000,
    avgInputTokens: 1_500,
    avgOutputTokens: 400,
    taskType: "chat",
    quality: "good_enough",
    repeatedPrefixPct: 40,
    batchablePct: 0,
    inferredFields: [],
    ...overrides,
  };
}

export function extraction(overrides: Partial<Extraction> = {}): Extraction {
  return { lines: [extractedLine()], notes: "", ...overrides };
}

/** A chat-completions body whose message content is `content`. */
export function completion(content: unknown): Response {
  const text = typeof content === "string" ? content : JSON.stringify(content);
  return new Response(
    JSON.stringify({ choices: [{ message: { content: text } }] }),
    {
      status: 200,
      headers: { "Content-Type": "application/json" },
    },
  );
}
