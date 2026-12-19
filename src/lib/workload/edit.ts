import { getModel, type ProviderId } from "@/lib/catalog/models";
import type { QualityRequirement, TaskType } from "@/lib/catalog/options";
import type { DraftLine, FieldKey } from "./draft";

/**
 * Applies a user edit to one field. Editing a field clears its AI mark
 * (the user has now confirmed or replaced it), and changing the provider
 * drops a model that no longer belongs to it.
 */
export function applyFieldChange(
  line: DraftLine,
  key: FieldKey | "label",
  value: string,
): DraftLine {
  if (key === "label") return { ...line, label: value };

  const marks = { ...line.marks };
  delete marks[key];
  const next: DraftLine = { ...line, marks };

  switch (key) {
    case "provider": {
      const provider = value as ProviderId | "";
      const model = getModel(line.modelId);
      if (!model || model.provider !== provider) {
        next.modelId = "";
        delete next.marks.modelId;
      }
      next.provider = provider;
      return next;
    }
    case "taskType":
      next.taskType = value as TaskType | "";
      return next;
    case "quality":
      next.quality = value as QualityRequirement | "";
      return next;
    case "modelId":
    case "requestsPerMonth":
    case "avgInputTokens":
    case "avgOutputTokens":
    case "repeatedPrefixPct":
    case "batchablePct":
      next[key] = value;
      return next;
  }
}
