import type { ModelTier } from "./models";

export const TASK_TYPE_IDS = [
  "chat",
  "classification_extraction",
  "summarization",
  "code_generation",
  "rag_qa",
  "agentic",
] as const;
export type TaskType = (typeof TASK_TYPE_IDS)[number];

export const QUALITY_IDS = [
  "must_stay_frontier",
  "good_enough",
  "cheapest_that_works",
] as const;
export type QualityRequirement = (typeof QUALITY_IDS)[number];

export const TASK_TYPE_LABELS: Record<TaskType, string> = {
  chat: "Chat",
  classification_extraction: "Classification / extraction",
  summarization: "Summarisation",
  code_generation: "Code generation",
  rag_qa: "RAG / Q&A",
  agentic: "Agentic / multi-step",
};

export const QUALITY_OPTIONS: ReadonlyArray<{
  value: QualityRequirement;
  label: string;
  description: string;
}> = [
  {
    value: "must_stay_frontier",
    label: "Must stay frontier",
    description: "Quality is critical; only top-tier models are acceptable.",
  },
  {
    value: "good_enough",
    label: "Good enough is fine",
    description: "A strong mid-tier model would do.",
  },
  {
    value: "cheapest_that_works",
    label: "Cheapest that works",
    description: "Lowest cost wins; small models are fine.",
  },
];

export const TIER_LABELS: Record<ModelTier, string> = {
  flagship: "Flagship",
  mid: "Mid-tier",
  small: "Smallest",
};
