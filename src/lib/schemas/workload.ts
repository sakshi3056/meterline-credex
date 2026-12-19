import { z } from "zod";
import { getModel, PROVIDER_IDS } from "@/lib/catalog/models";
import { QUALITY_IDS, TASK_TYPE_IDS } from "@/lib/catalog/options";

export const LIMITS = {
  maxLines: 10,
  maxLabelLength: 80,
  maxRequestsPerMonth: 10_000_000_000,
  maxInputTokens: 2_000_000,
  maxOutputTokens: 200_000,
} as const;

export const providerSchema = z.enum(PROVIDER_IDS, {
  error: "Select a provider",
});
export const taskTypeSchema = z.enum(TASK_TYPE_IDS, {
  error: "Select a task type",
});
export const qualitySchema = z.enum(QUALITY_IDS, {
  error: "Select a quality requirement",
});

const requiredOrNumber = (issue: { input?: unknown }): string =>
  issue.input === undefined ? "Required" : "Enter a number";

function wholeNumber(max: number) {
  return z
    .number({ error: requiredOrNumber })
    .int("Use a whole number")
    .min(1, "Must be at least 1")
    .max(max, `Must be at most ${max.toLocaleString("en-US")}`);
}

function percentage() {
  return z
    .number({ error: requiredOrNumber })
    .min(0, "Must be between 0 and 100")
    .max(100, "Must be between 0 and 100");
}

export const workloadLineSchema = z
  .object({
    id: z.string().min(1),
    label: z
      .string()
      .trim()
      .max(LIMITS.maxLabelLength, "Keep it under 80 characters"),
    provider: providerSchema,
    modelId: z
      .string({ error: "Select a model" })
      .refine((id) => getModel(id) !== undefined, "Select a model"),
    requestsPerMonth: wholeNumber(LIMITS.maxRequestsPerMonth),
    avgInputTokens: wholeNumber(LIMITS.maxInputTokens),
    avgOutputTokens: wholeNumber(LIMITS.maxOutputTokens),
    taskType: taskTypeSchema,
    quality: qualitySchema,
    repeatedPrefixPct: percentage(),
    batchablePct: percentage(),
  })
  .superRefine((line, ctx) => {
    const model = getModel(line.modelId);
    if (model && model.provider !== line.provider) {
      ctx.addIssue({
        code: "custom",
        path: ["modelId"],
        message: "This model does not belong to the selected provider",
      });
    }
  });
export type WorkloadLine = z.infer<typeof workloadLineSchema>;

export const workloadSchema = z.object({
  lines: z
    .array(workloadLineSchema)
    .min(1, "Add at least one workload line")
    .max(LIMITS.maxLines, `Use at most ${LIMITS.maxLines} lines`),
});
export type Workload = z.infer<typeof workloadSchema>;
