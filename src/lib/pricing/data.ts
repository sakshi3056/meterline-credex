/**
 * Official provider pricing. Every number traces to a page listed in
 * PRICING_SOURCES.md (a test keeps the two in sync). Checked 2026-12-16 by
 * reading each provider's own pages. Third-party calculators and blog posts
 * were NOT used. `null` = not published on the official page; the engine
 * treats it as unavailable and never substitutes another model's price.
 *
 * All values: USD per 1M tokens. See types.ts for the field semantics.
 */
import { usd } from "./money";
import type {
  CacheSpec,
  ModelPricing,
  PriceSheet,
  RateCard,
  SourceRef,
} from "./types";

const CHECKED = "2026-12-16";

const src = (label: string, url: string): SourceRef => ({
  label,
  url,
  checkedAt: CHECKED,
});

const card = (
  input: string,
  output: string,
  cacheRead: string | null,
  cacheWrite: string | "same_as_input" | null,
): RateCard => ({
  input: usd(input),
  output: usd(output),
  cacheRead: cacheRead === null ? null : usd(cacheRead),
  cacheWrite:
    cacheWrite === null || cacheWrite === "same_as_input"
      ? cacheWrite
      : usd(cacheWrite),
});

const open = (
  standard: RateCard,
  batch: RateCard | null,
  maxPromptTokens: number | null = null,
): PriceSheet => ({ maxPromptTokens, standard, batch });

/* ------------------------------------------------------------------ */
/* Sources                                                             */
/* ------------------------------------------------------------------ */

const ANTHROPIC_PRICING = src(
  "Anthropic pricing",
  "https://platform.claude.com/docs/en/about-claude/pricing",
);
const ANTHROPIC_CACHING = src(
  "Anthropic prompt caching",
  "https://platform.claude.com/docs/en/build-with-claude/prompt-caching",
);
const OPENAI_PRICING = src(
  "OpenAI API pricing",
  "https://developers.openai.com/api/docs/pricing",
);
const OPENAI_CACHING = src(
  "OpenAI prompt caching guide",
  "https://developers.openai.com/api/docs/guides/prompt-caching",
);
const GEMINI_PRICING = src(
  "Gemini API pricing",
  "https://ai.google.dev/gemini-api/docs/pricing",
);
const GEMINI_CACHING = src(
  "Gemini API context caching",
  "https://ai.google.dev/gemini-api/docs/caching",
);
const MISTRAL_PRICING = src(
  "Mistral API pricing",
  "https://docs.mistral.ai/inference/pricing",
);
const MISTRAL_CACHING = src(
  "Mistral prompt caching",
  "https://docs.mistral.ai/inference/conversations/advanced/prompt-caching",
);
const MISTRAL_BATCH = src(
  "Mistral batch processing",
  "https://docs.mistral.ai/inference/batch-processing",
);
const MISTRAL_MODELS = src(
  "Mistral models overview",
  "https://docs.mistral.ai/models.md",
);
const DEEPSEEK_PRICING = src(
  "DeepSeek models and pricing",
  "https://api-docs.deepseek.com/quick_start/pricing",
);
const DEEPSEEK_CACHING = src(
  "DeepSeek context caching",
  "https://api-docs.deepseek.com/guides/kv_cache",
);
const GROQ_CACHING = src(
  "Groq prompt caching",
  "https://console.groq.com/docs/prompt-caching",
);
const GROQ_120B = src(
  "Groq gpt-oss-120b model page",
  "https://console.groq.com/docs/model/openai/gpt-oss-120b",
);
const GROQ_20B = src(
  "Groq gpt-oss-20b model page",
  "https://console.groq.com/docs/model/openai/gpt-oss-20b",
);
const TOGETHER_MODELS = src(
  "Together serverless models",
  "https://docs.together.ai/docs/serverless/models.md",
);

/* ------------------------------------------------------------------ */
/* Cache specs                                                         */
/* ------------------------------------------------------------------ */

const anthropicCache: CacheSpec = {
  status: "supported",
  minPrefixTokens: 512, // Fable 5.2, Opus 5.5, Sonnet 5.5, Haiku 5.5
  ttlMinutes: 5, // default; 1-hour TTL costs 2x input to write and is not modelled
  batchStacking: "explicit_prices", // docs: caching multipliers stack with the Batch discount
  restrictions: [
    "Prompts shorter than the minimum are silently not cached.",
    "Cache entries become available only after the first response starts.",
    "Any change to tool definitions invalidates the whole cache.",
  ],
};

const openaiCache: CacheSpec = {
  status: "supported",
  minPrefixTokens: 1024,
  ttlMinutes: 30, // default; 12h TTL writes cost 2.5x input and is not modelled
  batchStacking: "explicit_prices", // pricing page Batch table lists cached-input and write rates
  restrictions: [
    "On GPT-6.2 and later, top-level `instructions` are billed at the uncached rate even on a hit; the engine assumes the repeated prefix sits in cacheable input.",
    "A matching minimum lifetime does not guarantee a hit; traffic above ~15 requests/minute can overflow to other machines.",
  ],
};

const geminiCacheVerified: CacheSpec = {
  status: "supported",
  minPrefixTokens: 4096,
  ttlMinutes: null, // implicit caching: no TTL published
  batchStacking: "explicit_prices", // Batch table lists its own context-caching price
  restrictions: [
    "Implicit caching gives no cost-saving guarantee; the engine uses an assumed hit rate.",
    "A per-hour storage fee applies to explicit caching only; the engine assumes implicit caching.",
  ],
};

const geminiCacheUnverified: CacheSpec = {
  status: "requirements_unverified",
  minPrefixTokens: null,
  ttlMinutes: null,
  batchStacking: "unknown",
  restrictions: [
    "The official caching page copy we could read does not list this model's minimum token count, so caching is skipped rather than assumed.",
  ],
};

const mistralCache: CacheSpec = {
  status: "supported",
  minPrefixTokens: 64, // docs: cache blocks are 64 tokens, no larger minimum stated
  ttlMinutes: null,
  batchStacking: "unknown",
  restrictions: [
    "Hit rate is not guaranteed even with a matching prompt_cache_key.",
    "Docs do not say whether caching applies to batch requests.",
  ],
};

const deepseekCache: CacheSpec = {
  status: "supported",
  minPrefixTokens: null, // docs state no minimum
  ttlMinutes: null, // "usually within a few hours to a few days", best effort
  batchStacking: "no", // no batch price is published
  restrictions: [
    "Best-effort cache: a 100% hit rate is not guaranteed.",
    "A prefix is not available until cache construction finishes (seconds).",
  ],
};

const groqCache: CacheSpec = {
  status: "supported",
  // Docs say "128 to 1024 tokens depending on the model" without a per-model
  // table, so the engine uses the upper bound (conservative).
  minPrefixTokens: 1024,
  ttlMinutes: 120,
  batchStacking: "no", // docs: no extra discount for cached tokens in batch
  restrictions: [
    "Docs give the minimum only as a 128-1024 range; the upper bound is used.",
  ],
};

const noCache: CacheSpec = {
  status: "unsupported",
  minPrefixTokens: null,
  ttlMinutes: null,
  batchStacking: "unknown",
  restrictions: [],
};

/* ------------------------------------------------------------------ */
/* Models                                                              */
/* ------------------------------------------------------------------ */

const ANTHROPIC_NOTE =
  "Batch cache prices are the batch input price × the documented cache multipliers (docs: caching multipliers stack with the Batch discount).";

export const MODEL_PRICING: readonly ModelPricing[] = [
  /* ---------------- OpenAI ---------------- */
  ...(
    [
      [
        "gpt-6.3-astra",
        card("8", "40", "0.40", "10"),
        card("4", "20", "0.20", "5"),
      ],
      [
        "gpt-6.2-sol",
        card("2", "10", "0.10", "2.50"),
        card("1", "5", "0.05", "1.25"),
      ],
      [
        "gpt-6-luna",
        card("0.10", "0.50", "0.01", "0.125"),
        card("0.05", "0.25", "0.005", "0.0625"),
      ],
    ] as const
  ).map(([modelId, standard, batch]): ModelPricing => ({
    modelId,
    status: "current",
    currency: "USD",
    windows: [
      {
        effectiveFrom: null,
        effectiveUntil: null,
        sheets: [open(standard, batch, 272_000)],
      },
    ],
    cache: openaiCache,
    sources: [OPENAI_PRICING, OPENAI_CACHING],
    notes: [
      "Standard tab, short context (up to 272,000 input tokens). Long-context rates were not captured, so larger prompts are unpriced.",
      "Cache write = 30-minute TTL rate. Batch = the Batch/Flex tab (Batch API).",
    ],
  })),

  /* ---------------- Anthropic ---------------- */
  ...(
    [
      [
        "claude-fable-5-2",
        card("8", "40", "0.20", "10"),
        card("4", "20", "0.10", "5"),
      ],
      [
        "claude-opus-5-5",
        card("4", "20", "0.20", "5"),
        card("2", "10", "0.10", "2.50"),
      ],
      [
        "claude-sonnet-5-5",
        card("2", "10", "0.10", "2.50"),
        card("1", "5", "0.05", "1.25"),
      ],
    ] as const
  ).map(([modelId, standard, batch]): ModelPricing => ({
    modelId,
    status: "current",
    currency: "USD",
    windows: [
      {
        effectiveFrom: null,
        effectiveUntil: null,
        sheets: [open(standard, batch)],
      },
    ],
    cache: anthropicCache,
    sources: [ANTHROPIC_PRICING, ANTHROPIC_CACHING],
    notes: [
      "Cache write = 5-minute TTL rate. Batch input/output = 50% of standard.",
      ANTHROPIC_NOTE,
    ],
  })),
  {
    modelId: "claude-haiku-5-5",
    status: "current",
    currency: "USD",
    windows: [
      {
        effectiveFrom: null,
        effectiveUntil: null,
        sheets: [
          open(
            card("0.10", "0.50", "0.01", "0.125"),
            card("0.05", "0.25", "0.005", "0.0625"),
            100_000,
          ),
          open(
            card("0.50", "2.50", "0.05", "0.625"),
            card("0.25", "1.25", "0.025", "0.3125"),
          ),
        ],
      },
    ],
    cache: anthropicCache,
    sources: [ANTHROPIC_PRICING, ANTHROPIC_CACHING],
    notes: [
      "Two price tiers: prompts up to 100,000 tokens, and prompts over 100,000 tokens.",
      ANTHROPIC_NOTE,
    ],
  },

  /* ---------------- Google ---------------- */
  {
    modelId: "gemini-3.1-pro-preview",
    status: "preview",
    currency: "USD",
    windows: [
      {
        effectiveFrom: null,
        effectiveUntil: null,
        sheets: [
          open(
            card("2", "12", "0.20", "same_as_input"),
            card("1", "6", "0.20", "same_as_input"),
            200_000,
          ),
          open(
            card("4", "18", "0.40", "same_as_input"),
            card("2", "9", "0.40", "same_as_input"),
          ),
        ],
      },
    ],
    cache: geminiCacheVerified,
    sources: [GEMINI_PRICING, GEMINI_CACHING],
    notes: [
      'The model ID carries Google\'s "preview" label (the models page states no section for it). Two tiers: prompts up to 200k tokens, and over 200k.',
      "The pricing page copy we read was last updated 2026-10-27; re-check before launch.",
    ],
  },
  {
    modelId: "gemini-3.7-flash",
    // Price schedule is on an undated copy of Google's pricing page, but the
    // models page copy does not list this model. Priceable, never a target.
    status: "unverified",
    currency: "USD",
    windows: [
      {
        effectiveFrom: null,
        effectiveUntil: "2026-12-31",
        sheets: [
          open(
            card("0.75", "3.75", "0.075", "same_as_input"),
            card("0.375", "1.875", "0.0375", "same_as_input"),
          ),
        ],
      },
      {
        effectiveFrom: "2027-01-01",
        effectiveUntil: null,
        sheets: [
          open(
            card("1.50", "7.50", "0.15", "same_as_input"),
            card("0.75", "3.75", "0.075", "same_as_input"),
          ),
        ],
      },
    ],
    cache: geminiCacheUnverified,
    sources: [GEMINI_PRICING, GEMINI_CACHING],
    notes: [
      "Introductory prices through 2026-12-31; standard prices from 2027-01-01 (both stated on Google's page).",
      "The pricing-page copy listing this model carries no date, and Google's models page copy (2026-11-02) does not list gemini-3.7-flash (it lists 3.6 and 3.8 Flash). Availability is unconfirmed, so it is priced for existing workloads but never recommended.",
    ],
  },
  {
    modelId: "gemini-3.5-flash-lite",
    status: "current",
    currency: "USD",
    windows: [
      {
        effectiveFrom: null,
        effectiveUntil: null,
        sheets: [
          open(
            card("0.30", "2.50", "0.03", "same_as_input"),
            card("0.15", "1.25", "0.02", "same_as_input"),
          ),
        ],
      },
    ],
    cache: geminiCacheUnverified,
    sources: [GEMINI_PRICING, GEMINI_CACHING],
    notes: [
      "The pricing page copy we read was last updated 2026-10-27; re-check before launch.",
    ],
  },

  /* ---------------- Mistral ---------------- */
  {
    modelId: "mistral-large-4",
    // The fetched models page shows no status label for this model.
    status: "current",
    currency: "USD",
    windows: [
      {
        effectiveFrom: null,
        effectiveUntil: null,
        sheets: [open(card("0.7", "2.1", "0.07", "same_as_input"), null)],
      },
    ],
    cache: mistralCache,
    sources: [MISTRAL_PRICING, MISTRAL_CACHING, MISTRAL_BATCH, MISTRAL_MODELS],
    notes: [
      "The fetched models page shows no preview/deprecation label. A search excerpt of the same page suggested 'Public Preview'; that was not accepted as a source and is unconfirmed, so re-check before launch.",
      "Mistral's batch page states a 50% discount but not which models it covers, and the pricing page lists no batch values, so batch is treated as unpublished.",
    ],
  },
  {
    modelId: "mistral-small-2603",
    status: "current",
    currency: "USD",
    windows: [
      {
        effectiveFrom: null,
        effectiveUntil: null,
        sheets: [open(card("0.15", "0.6", null, null), null)],
      },
    ],
    cache: mistralCache,
    sources: [MISTRAL_PRICING, MISTRAL_CACHING, MISTRAL_BATCH, MISTRAL_MODELS],
    notes: [
      "The pricing page text we read lists no cached-input price for this model, so caching is skipped.",
      "Mistral's batch page states a 50% discount but not which models it covers, and the pricing page lists no batch values, so batch is treated as unpublished.",
    ],
  },
  {
    modelId: "ministral-3b-2512",
    status: "current",
    currency: "USD",
    windows: [
      {
        effectiveFrom: null,
        effectiveUntil: null,
        sheets: [open(card("0.1", "0.1", null, null), null)],
      },
    ],
    cache: mistralCache,
    sources: [MISTRAL_PRICING, MISTRAL_CACHING, MISTRAL_BATCH, MISTRAL_MODELS],
    notes: [
      "The pricing page text we read lists no cached-input price for this model, so caching is skipped.",
      "Mistral's batch page states a 50% discount but not which models it covers, and the pricing page lists no batch values, so batch is treated as unpublished.",
    ],
  },

  /* ---------------- DeepSeek ---------------- */
  ...(
    [
      ["deepseek-v4-pro", card("1.32", "3.96", "0.044", "same_as_input")],
      ["deepseek-flash", card("0.30", "1.20", "0.006", "same_as_input")],
    ] as const
  ).map(([modelId, standard]): ModelPricing => ({
    modelId,
    status: "current",
    currency: "USD",
    windows: [
      {
        effectiveFrom: null,
        effectiveUntil: null,
        sheets: [open(standard, null)],
      },
    ],
    cache: deepseekCache,
    sources: [DEEPSEEK_PRICING, DEEPSEEK_CACHING],
    notes: [
      "Peak-hour rates (the list price); off-peak is half. The engine uses peak so savings are not overstated.",
      "No batch discount is published, so batch is unavailable.",
      "Cache miss is billed at the standard input rate; the pricing table has no separate write rate.",
    ],
  })),

  /* ---------------- Open-weight (hosted) ---------------- */
  {
    modelId: "groq-gpt-oss-120b",
    status: "current",
    currency: "USD",
    windows: [
      {
        effectiveFrom: null,
        effectiveUntil: null,
        sheets: [
          open(
            card("0.33", "0.71", "0.17", "same_as_input"),
            // Batch = 50% off all tokens (Groq caching docs).
            card("0.165", "0.355", null, null),
            131_072,
          ),
        ],
      },
    ],
    cache: groqCache,
    sources: [GROQ_120B, GROQ_CACHING],
    notes: [
      "Prices as shown on Groq's model page (displayed as tokens per $1; read as USD per 1M tokens). Context window 131,072 tokens is stated on the page.",
      "Groq's pricing page lists no per-token prices; older third-party figures ($0.15/$0.60) are out of date.",
      "Batch = 50% off all tokens per the caching docs; cached tokens get no extra batch discount.",
    ],
  },
  {
    modelId: "groq-gpt-oss-20b",
    status: "current",
    currency: "USD",
    windows: [
      {
        effectiveFrom: null,
        effectiveUntil: null,
        sheets: [
          open(
            card("0.17", "0.36", "0.09", "same_as_input"),
            card("0.085", "0.18", null, null),
            131_072,
          ),
        ],
      },
    ],
    cache: groqCache,
    sources: [GROQ_20B, GROQ_CACHING],
    notes: [
      "Prices as shown on Groq's model page. Context window 131,072 tokens is stated on the page.",
      "Batch = 50% off all tokens per the caching docs; cached tokens get no extra batch discount.",
    ],
  },
  {
    modelId: "together-llama-3.3-70b",
    status: "unverified",
    currency: "USD",
    windows: [],
    cache: noCache,
    sources: [TOGETHER_MODELS],
    notes: [
      "Together's serverless models table does not list meta-llama/Llama-3.3-70B-Instruct-Turbo, and no official price was found. Unpriced: never a target, and a line using it cannot be costed.",
    ],
  },
];

const BY_MODEL: ReadonlyMap<string, ModelPricing> = new Map(
  MODEL_PRICING.map((entry) => [entry.modelId, entry]),
);

export function getModelPricing(modelId: string): ModelPricing | undefined {
  return BY_MODEL.get(modelId);
}
