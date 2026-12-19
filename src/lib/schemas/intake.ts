import { z } from "zod";
import { getModel } from "@/lib/catalog/models";
import { FIELD_KEYS } from "@/lib/workload/draft";
import {
  LIMITS,
  providerSchema,
  qualitySchema,
  taskTypeSchema,
} from "./workload";

export const INTAKE_MIN_CHARS = 10;
export const INTAKE_MAX_CHARS = 2000;

export const intakeRequestSchema = z.object({
  description: z
    .string({ error: "Describe your workload in a sentence or two" })
    .trim()
    .min(INTAKE_MIN_CHARS, "Describe your workload in a sentence or two")
    .max(
      INTAKE_MAX_CHARS,
      `Keep the description under ${INTAKE_MAX_CHARS.toLocaleString("en-US")} characters`,
    ),
});

/**
 * Shape the LLM must return (sent as a strict JSON Schema).
 * Every key is required; unknown values are `null`, never omitted.
 * Range checks are deliberately NOT here: the user reviews values and the
 * workload schema validates them before any calculation.
 */
export const extractedLineSchema = z.object({
  label: z.string(),
  provider: providerSchema.nullable(),
  modelId: z.string().nullable(),
  requestsPerMonth: z.number().nullable(),
  avgInputTokens: z.number().nullable(),
  avgOutputTokens: z.number().nullable(),
  taskType: taskTypeSchema.nullable(),
  quality: qualitySchema.nullable(),
  repeatedPrefixPct: z.number().nullable(),
  batchablePct: z.number().nullable(),
  inferredFields: z.array(z.enum(FIELD_KEYS)),
});
export type ExtractedLine = z.infer<typeof extractedLineSchema>;

export const extractionSchema = z.object({
  lines: z.array(extractedLineSchema).max(LIMITS.maxLines),
  notes: z.string(),
});
export type Extraction = z.infer<typeof extractionSchema>;

/** JSON Schema for OpenAI strict structured outputs, derived from the Zod schema. */
export function extractionJsonSchema(): Record<string, unknown> {
  const { $schema: _ignored, ...schema } = z.toJSONSchema(
    extractionSchema,
  ) as Record<string, unknown>;
  void _ignored;
  return schema;
}

/**
 * Semantic clean-up after schema validation:
 * an unknown model id becomes null (user must pick), and a known model
 * always determines its provider, so provider/model can never disagree.
 */
export function normalizeExtraction(extraction: Extraction): Extraction {
  return {
    notes: extraction.notes.trim().slice(0, 500),
    lines: extraction.lines.map((line) => {
      const model = line.modelId === null ? undefined : getModel(line.modelId);
      return {
        ...line,
        label: line.label.trim().slice(0, LIMITS.maxLabelLength),
        modelId: model ? model.id : null,
        provider: model ? model.provider : line.provider,
        inferredFields: [...new Set(line.inferredFields)],
      };
    }),
  };
}

export const INTAKE_FAILURE_REASONS = [
  "invalid_request",
  "payload_too_large",
  "rate_limited",
  "daily_cap",
  "not_configured",
  "timeout",
  "upstream_error",
  "invalid_output",
  "no_workload",
  "network",
  "unavailable",
] as const;
export type IntakeFailureReason = (typeof INTAKE_FAILURE_REASONS)[number];

/** What the API returns and the client re-validates before trusting it. */
export const intakeResponseSchema = z.discriminatedUnion("ok", [
  z.object({
    ok: z.literal(true),
    lines: z.array(extractedLineSchema).min(1).max(LIMITS.maxLines),
    notes: z.string(),
  }),
  z.object({
    ok: z.literal(false),
    reason: z.enum(INTAKE_FAILURE_REASONS),
    message: z.string(),
  }),
]);
export type IntakeResponse = z.infer<typeof intakeResponseSchema>;
