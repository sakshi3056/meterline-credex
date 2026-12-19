import { getModel } from "@/lib/catalog/models";
import type { ExtractedLine } from "@/lib/schemas/intake";
import { LIMITS } from "@/lib/schemas/workload";
import {
  createEmptyLine,
  isPristine,
  newId,
  type DraftLine,
  type FieldKey,
  type FieldMarks,
} from "./draft";
import type { FormState } from "./persistence";

function countToString(value: number | null): string {
  return value === null ? "" : String(Math.round(value));
}

function percentToString(value: number | null): string {
  return value === null ? "" : String(Math.round(value * 10) / 10);
}

/** Converts a validated AI extraction into an editable draft with field marks. */
export function extractedToDraft(line: ExtractedLine): DraftLine {
  const model = line.modelId === null ? undefined : getModel(line.modelId);
  const draft: DraftLine = {
    ...createEmptyLine(newId()),
    label: line.label,
    provider: model ? model.provider : (line.provider ?? ""),
    modelId: model ? model.id : "",
    requestsPerMonth: countToString(line.requestsPerMonth),
    avgInputTokens: countToString(line.avgInputTokens),
    avgOutputTokens: countToString(line.avgOutputTokens),
    taskType: line.taskType ?? "",
    quality: line.quality ?? "",
    repeatedPrefixPct: percentToString(line.repeatedPrefixPct),
    batchablePct: percentToString(line.batchablePct),
  };

  const isEmpty: Record<FieldKey, boolean> = {
    provider: draft.provider === "",
    modelId: draft.modelId === "",
    requestsPerMonth: draft.requestsPerMonth === "",
    avgInputTokens: draft.avgInputTokens === "",
    avgOutputTokens: draft.avgOutputTokens === "",
    taskType: draft.taskType === "",
    quality: draft.quality === "",
    repeatedPrefixPct: draft.repeatedPrefixPct === "",
    batchablePct: draft.batchablePct === "",
  };

  // These two have a safe neutral default, so an omission is a default, not a gap.
  for (const key of ["repeatedPrefixPct", "batchablePct"] as const) {
    if (isEmpty[key]) {
      draft[key] = "0";
      isEmpty[key] = false;
      draft.marks[key] = "inferred";
    }
  }

  const marks: FieldMarks = { ...draft.marks };
  for (const key of Object.keys(isEmpty) as FieldKey[]) {
    if (isEmpty[key]) marks[key] = "missing";
    else if (line.inferredFields.includes(key)) marks[key] = "inferred";
  }
  // A model the user did not state makes its provider an inference too.
  if (marks.modelId === "inferred" && draft.provider !== "") {
    marks.provider = "inferred";
  }
  draft.marks = marks;
  return draft;
}

export interface ApplyResult {
  state: FormState;
  added: number;
  truncated: boolean;
}

/**
 * Replaces an untouched form with the extracted lines; otherwise appends them
 * (never overwriting what the user already typed), capped at the line limit.
 */
export function applyExtraction(
  state: FormState,
  extracted: readonly ExtractedLine[],
): ApplyResult {
  const incoming = extracted.map(extractedToDraft);
  const base = isPristine(state.lines) ? [] : state.lines;
  const room = Math.max(0, LIMITS.maxLines - base.length);
  const accepted = incoming.slice(0, room);
  return {
    state: { ...state, lines: [...base, ...accepted] },
    added: accepted.length,
    truncated: accepted.length < incoming.length,
  };
}
