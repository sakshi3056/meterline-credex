import type { ProviderId } from "@/lib/catalog/models";
import type { QualityRequirement, TaskType } from "@/lib/catalog/options";
import { workloadLineSchema, type WorkloadLine } from "@/lib/schemas/workload";

export const FIELD_KEYS = [
  "provider",
  "modelId",
  "requestsPerMonth",
  "avgInputTokens",
  "avgOutputTokens",
  "taskType",
  "quality",
  "repeatedPrefixPct",
  "batchablePct",
] as const;
export type FieldKey = (typeof FIELD_KEYS)[number];

/** "inferred": estimated by the AI. "missing": the AI could not find it. */
export type FieldMark = "inferred" | "missing";
export type FieldMarks = Partial<Record<FieldKey, FieldMark>>;

/** Editable form state: numbers are strings so half-typed input is representable. */
export interface DraftLine {
  id: string;
  label: string;
  provider: ProviderId | "";
  modelId: string;
  requestsPerMonth: string;
  avgInputTokens: string;
  avgOutputTokens: string;
  taskType: TaskType | "";
  quality: QualityRequirement | "";
  repeatedPrefixPct: string;
  batchablePct: string;
  marks: FieldMarks;
}

export function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `line-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

export function createEmptyLine(id: string = newId()): DraftLine {
  return {
    id,
    label: "",
    provider: "",
    modelId: "",
    requestsPerMonth: "",
    avgInputTokens: "",
    avgOutputTokens: "",
    taskType: "",
    quality: "",
    repeatedPrefixPct: "0",
    batchablePct: "0",
    marks: {},
  };
}

/** True when the form is still a single, untouched empty line. */
export function isPristine(lines: readonly DraftLine[]): boolean {
  const [only] = lines;
  if (lines.length !== 1 || !only) return false;
  const empty = createEmptyLine(only.id);
  return JSON.stringify(only) === JSON.stringify(empty);
}

export type LineErrors = Partial<Record<FieldKey | "label", string>>;

export type DraftValidation =
  | { ok: true; lines: WorkloadLine[] }
  | { ok: false; errors: Record<string, LineErrors>; errorCount: number };

/** Turns "1,200" / " 40000 " into a number; "" into undefined; junk into NaN. */
export function parseNumericInput(raw: string): number | undefined {
  const cleaned = raw.replace(/[,_\s]/g, "");
  if (cleaned === "") return undefined;
  return Number(cleaned);
}

function toCandidate(line: DraftLine) {
  return {
    id: line.id,
    label: line.label,
    provider: line.provider === "" ? undefined : line.provider,
    modelId: line.modelId === "" ? undefined : line.modelId,
    requestsPerMonth: parseNumericInput(line.requestsPerMonth),
    avgInputTokens: parseNumericInput(line.avgInputTokens),
    avgOutputTokens: parseNumericInput(line.avgOutputTokens),
    taskType: line.taskType === "" ? undefined : line.taskType,
    quality: line.quality === "" ? undefined : line.quality,
    repeatedPrefixPct: parseNumericInput(line.repeatedPrefixPct),
    batchablePct: parseNumericInput(line.batchablePct),
  };
}

/** Validates every draft line with the shared Zod schema. */
export function validateDraftLines(
  lines: readonly DraftLine[],
): DraftValidation {
  const valid: WorkloadLine[] = [];
  const errors: Record<string, LineErrors> = {};
  let errorCount = 0;

  for (const line of lines) {
    const result = workloadLineSchema.safeParse(toCandidate(line));
    if (result.success) {
      valid.push(result.data);
      continue;
    }
    const lineErrors: LineErrors = {};
    for (const issue of result.error.issues) {
      const key = issue.path[0];
      if (typeof key !== "string" || key === "id") continue;
      const field = key as FieldKey | "label";
      if (lineErrors[field] === undefined) {
        lineErrors[field] = issue.message;
        errorCount += 1;
      }
    }
    errors[line.id] = lineErrors;
  }

  if (errorCount > 0) return { ok: false, errors, errorCount };
  return { ok: true, lines: valid };
}
