/**
 * Model catalog: identity and tier only. NO prices live here.
 * Prices belong to the cost engine (Phase 3) and must trace to PRICING_SOURCES.md.
 *
 * Verified 2026-12-15 against each provider's official model docs:
 *  - OpenAI:    https://developers.openai.com/api/docs/models
 *  - Anthropic: https://platform.claude.com/docs/en/models/overview
 *  - Google:    https://ai.google.dev/gemini-api/docs/models
 *  - Mistral:   https://docs.mistral.ai/models
 *  - DeepSeek:  https://api-docs.deepseek.com/updates/
 *  - Groq:      https://console.groq.com/docs/models
 *  - Together:  https://www.together.ai/pricing
 */

export const PROVIDER_IDS = [
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "open_weight",
] as const;
export type ProviderId = (typeof PROVIDER_IDS)[number];

export const MODEL_TIER_IDS = ["flagship", "mid", "small"] as const;
export type ModelTier = (typeof MODEL_TIER_IDS)[number];

export interface ModelEntry {
  /** Stable catalog id used in forms, storage and URLs. */
  readonly id: string;
  readonly provider: ProviderId;
  readonly name: string;
  /** The model identifier sent to the provider's API. */
  readonly apiId: string;
  /** Hosting provider for open-weight models. */
  readonly host?: string;
  readonly tier: ModelTier;
  readonly note?: string;
}

export const PROVIDER_LABELS: Record<ProviderId, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Google Gemini",
  mistral: "Mistral",
  deepseek: "DeepSeek",
  open_weight: "Open-weight (hosted)",
};

export const MODELS: readonly ModelEntry[] = [
  // OpenAI
  {
    id: "gpt-6.3-astra",
    provider: "openai",
    name: "GPT-6.3 Astra",
    apiId: "gpt-6.3-astra",
    tier: "flagship",
  },
  {
    id: "gpt-6.2-sol",
    provider: "openai",
    name: "GPT-6.2 Sol",
    apiId: "gpt-6.2-sol",
    tier: "mid",
  },
  {
    id: "gpt-6-luna",
    provider: "openai",
    name: "GPT-6 Luna",
    apiId: "gpt-6-luna",
    tier: "small",
  },

  // Anthropic
  {
    id: "claude-fable-5-2",
    provider: "anthropic",
    name: "Claude Fable 5.2",
    apiId: "claude-fable-5-2",
    tier: "flagship",
  },
  {
    id: "claude-opus-5-5",
    provider: "anthropic",
    name: "Claude Opus 5.5",
    apiId: "claude-opus-5-5",
    tier: "flagship",
    note: "Second flagship-tier entry so Opus users can select their actual model.",
  },
  {
    id: "claude-sonnet-5-5",
    provider: "anthropic",
    name: "Claude Sonnet 5.5",
    apiId: "claude-sonnet-5-5",
    tier: "mid",
  },
  {
    id: "claude-haiku-5-5",
    provider: "anthropic",
    name: "Claude Haiku 5.5",
    apiId: "claude-haiku-5-5",
    tier: "small",
  },

  // Google
  {
    id: "gemini-3.1-pro-preview",
    provider: "google",
    name: "Gemini 3.1 Pro (preview)",
    apiId: "gemini-3.1-pro-preview",
    tier: "flagship",
    note: "Google lists Pro as Preview; no stable Pro model at time of check.",
  },
  {
    id: "gemini-3.7-flash",
    provider: "google",
    name: "Gemini 3.7 Flash",
    apiId: "gemini-3.7-flash",
    tier: "mid",
  },
  {
    id: "gemini-3.5-flash-lite",
    provider: "google",
    name: "Gemini 3.5 Flash-Lite",
    apiId: "gemini-3.5-flash-lite",
    tier: "small",
  },

  // Mistral
  {
    id: "mistral-large-4",
    provider: "mistral",
    name: "Mistral Large 4",
    apiId: "mistral-large-4",
    tier: "flagship",
  },
  {
    id: "mistral-small-2603",
    provider: "mistral",
    name: "Mistral Small 4",
    apiId: "mistral-small-2603",
    tier: "mid",
    note: "Medium 3.5 is deprecated (retires 2027-04-30), so Small 4 is the mid tier.",
  },
  {
    id: "ministral-3b-2512",
    provider: "mistral",
    name: "Ministral 3 (3B)",
    apiId: "ministral-3b-2512",
    tier: "small",
  },

  // DeepSeek: the docs list only two current models, so there is no mid tier.
  {
    id: "deepseek-v4-pro",
    provider: "deepseek",
    name: "DeepSeek V4 Pro",
    apiId: "deepseek-v4-pro",
    tier: "flagship",
  },
  {
    id: "deepseek-flash",
    provider: "deepseek",
    name: "DeepSeek V4.1 Flash",
    apiId: "deepseek-flash",
    tier: "small",
  },

  // Open-weight models with a public per-token price on the host's own page.
  {
    id: "groq-gpt-oss-120b",
    provider: "open_weight",
    name: "gpt-oss-120b (Groq)",
    apiId: "openai/gpt-oss-120b",
    host: "Groq",
    tier: "flagship",
  },
  {
    id: "together-llama-3.3-70b",
    provider: "open_weight",
    name: "Llama 3.3 70B (Together)",
    apiId: "meta-llama/Llama-3.3-70B-Instruct-Turbo",
    host: "Together AI",
    tier: "mid",
    note: "Groq lists Llama as enterprise-only with no public price, so Llama is priced via Together.",
  },
  {
    id: "groq-gpt-oss-20b",
    provider: "open_weight",
    name: "gpt-oss-20b (Groq)",
    apiId: "openai/gpt-oss-20b",
    host: "Groq",
    tier: "small",
  },
];

const BY_ID: ReadonlyMap<string, ModelEntry> = new Map(
  MODELS.map((model) => [model.id, model]),
);

export function getModel(id: string): ModelEntry | undefined {
  return BY_ID.get(id);
}

export function modelsForProvider(provider: ProviderId): ModelEntry[] {
  return MODELS.filter((model) => model.provider === provider);
}
