import { z } from "zod";
import { PROVIDER_IDS } from "@/lib/catalog/models";
import { QUALITY_IDS, TASK_TYPE_IDS } from "@/lib/catalog/options";
import { LIMITS } from "@/lib/schemas/workload";
import { createEmptyLine, FIELD_KEYS, type DraftLine } from "./draft";
import { INTAKE_MAX_CHARS } from "@/lib/schemas/intake";

export const STORAGE_KEY = "meterline.workload.v1";
const STORAGE_VERSION = 1;

export interface FormState {
  lines: DraftLine[];
  intakeText: string;
}

const draftLineSchema = z.object({
  id: z.string().min(1),
  label: z.string().max(200),
  provider: z.enum([...PROVIDER_IDS, ""]),
  modelId: z.string().max(100),
  requestsPerMonth: z.string().max(30),
  avgInputTokens: z.string().max(30),
  avgOutputTokens: z.string().max(30),
  taskType: z.enum([...TASK_TYPE_IDS, ""]),
  quality: z.enum([...QUALITY_IDS, ""]),
  repeatedPrefixPct: z.string().max(30),
  batchablePct: z.string().max(30),
  marks: z.partialRecord(z.enum(FIELD_KEYS), z.enum(["inferred", "missing"])),
});

const persistedSchema = z.object({
  version: z.literal(STORAGE_VERSION),
  lines: z.array(draftLineSchema).min(1).max(LIMITS.maxLines),
  intakeText: z.string().max(INTAKE_MAX_CHARS * 2),
});

export function createDefaultState(): FormState {
  return { lines: [createEmptyLine()], intakeText: "" };
}

export function serializeState(state: FormState): string {
  return JSON.stringify({ version: STORAGE_VERSION, ...state });
}

/** Never throws: anything corrupt, outdated or tampered with yields a fresh form. */
export function deserializeState(raw: string | null): FormState {
  if (raw === null) return createDefaultState();
  try {
    const parsed = persistedSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return createDefaultState();
    return { lines: parsed.data.lines, intakeText: parsed.data.intakeText };
  } catch {
    return createDefaultState();
  }
}
