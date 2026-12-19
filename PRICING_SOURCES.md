# PRICING_SOURCES.md

Every price in the cost engine, with the official URL and the date it was checked. Source of truth in code: `src/lib/pricing/data.ts`. A test keeps this file and that data in sync.

**Rules.** Only each provider's own pages are used. Third-party calculators, aggregators and blog posts are not sources. A price that is not on the official page is stored as `null` and the engine treats it as unavailable. Dollar amounts are USD per 1M tokens. All pages were checked on 2026-12-16; where the page copy we could read carried an older "last updated" date, the entry says so.

**Not provider pricing.** Meterline's flat 20% committed-capacity discount is an _assumed commercial offer_, not a published price. It is configured separately (`committedCapacity` in `src/lib/engine/config.ts`) and reported separately in results. It appears in no table below.

## OpenAI

- GPT-6.3 Astra (prompts up to 272,000 tokens): input $8.00 / output $40.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-16
  - Prompt caching (prompts up to 272,000 tokens): write $10.00 / read $0.40 per 1M tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-16
  - Batch (prompts up to 272,000 tokens): input $4.00 / output $20.00, cached read $0.20 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-16
  - Status: current.
  - Standard tab, short context (up to 272,000 input tokens). Long-context rates were not captured, so larger prompts are unpriced.
  - Cache write = 30-minute TTL rate. Batch = the Batch/Flex tab (Batch API).
  - Cache requirements: supported; minimum prefix 1024; TTL 30 min; batch stacking: explicit_prices.
  - Restriction: On GPT-6.2 and later, top-level `instructions` are billed at the uncached rate even on a hit; the engine assumes the repeated prefix sits in cacheable input.
  - Restriction: A matching minimum lifetime does not guarantee a hit; traffic above ~15 requests/minute can overflow to other machines.
- GPT-6.2 Sol (prompts up to 272,000 tokens): input $2.00 / output $10.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-16
  - Prompt caching (prompts up to 272,000 tokens): write $2.50 / read $0.10 per 1M tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-16
  - Batch (prompts up to 272,000 tokens): input $1.00 / output $5.00, cached read $0.05 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-16
  - Status: current.
  - Standard tab, short context (up to 272,000 input tokens). Long-context rates were not captured, so larger prompts are unpriced.
  - Cache write = 30-minute TTL rate. Batch = the Batch/Flex tab (Batch API).
  - Cache requirements: supported; minimum prefix 1024; TTL 30 min; batch stacking: explicit_prices.
  - Restriction: On GPT-6.2 and later, top-level `instructions` are billed at the uncached rate even on a hit; the engine assumes the repeated prefix sits in cacheable input.
  - Restriction: A matching minimum lifetime does not guarantee a hit; traffic above ~15 requests/minute can overflow to other machines.
- GPT-6 Luna (prompts up to 272,000 tokens): input $0.10 / output $0.50 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-16
  - Prompt caching (prompts up to 272,000 tokens): write $0.125 / read $0.01 per 1M tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-16
  - Batch (prompts up to 272,000 tokens): input $0.05 / output $0.25, cached read $0.005 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-16
  - Status: current.
  - Standard tab, short context (up to 272,000 input tokens). Long-context rates were not captured, so larger prompts are unpriced.
  - Cache write = 30-minute TTL rate. Batch = the Batch/Flex tab (Batch API).
  - Cache requirements: supported; minimum prefix 1024; TTL 30 min; batch stacking: explicit_prices.
  - Restriction: On GPT-6.2 and later, top-level `instructions` are billed at the uncached rate even on a hit; the engine assumes the repeated prefix sits in cacheable input.
  - Restriction: A matching minimum lifetime does not guarantee a hit; traffic above ~15 requests/minute can overflow to other machines.

## Anthropic

- Claude Fable 5.2: input $8.00 / output $40.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-16
  - Prompt caching: write $10.00 / read $0.20 per 1M tokens — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-16
  - Batch: input $4.00 / output $20.00, cached read $0.10 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-16
  - Status: current.
  - Cache write = 5-minute TTL rate. Batch input/output = 50% of standard.
  - Batch cache prices are the batch input price × the documented cache multipliers (docs: caching multipliers stack with the Batch discount).
  - Cache requirements: supported; minimum prefix 512; TTL 5 min; batch stacking: explicit_prices.
  - Restriction: Prompts shorter than the minimum are silently not cached.
  - Restriction: Cache entries become available only after the first response starts.
  - Restriction: Any change to tool definitions invalidates the whole cache.
- Claude Opus 5.5: input $4.00 / output $20.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-16
  - Prompt caching: write $5.00 / read $0.20 per 1M tokens — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-16
  - Batch: input $2.00 / output $10.00, cached read $0.10 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-16
  - Status: current.
  - Cache write = 5-minute TTL rate. Batch input/output = 50% of standard.
  - Batch cache prices are the batch input price × the documented cache multipliers (docs: caching multipliers stack with the Batch discount).
  - Cache requirements: supported; minimum prefix 512; TTL 5 min; batch stacking: explicit_prices.
  - Restriction: Prompts shorter than the minimum are silently not cached.
  - Restriction: Cache entries become available only after the first response starts.
  - Restriction: Any change to tool definitions invalidates the whole cache.
- Claude Sonnet 5.5: input $2.00 / output $10.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-16
  - Prompt caching: write $2.50 / read $0.10 per 1M tokens — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-16
  - Batch: input $1.00 / output $5.00, cached read $0.05 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-16
  - Status: current.
  - Cache write = 5-minute TTL rate. Batch input/output = 50% of standard.
  - Batch cache prices are the batch input price × the documented cache multipliers (docs: caching multipliers stack with the Batch discount).
  - Cache requirements: supported; minimum prefix 512; TTL 5 min; batch stacking: explicit_prices.
  - Restriction: Prompts shorter than the minimum are silently not cached.
  - Restriction: Cache entries become available only after the first response starts.
  - Restriction: Any change to tool definitions invalidates the whole cache.
- Claude Haiku 5.5 (prompts up to 100,000 tokens): input $0.10 / output $0.50 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-16
  - Prompt caching (prompts up to 100,000 tokens): write $0.125 / read $0.01 per 1M tokens — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-16
  - Batch (prompts up to 100,000 tokens): input $0.05 / output $0.25, cached read $0.005 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-16
- Claude Haiku 5.5 (larger prompts): input $0.50 / output $2.50 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-16
  - Prompt caching (larger prompts): write $0.625 / read $0.05 per 1M tokens — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-16
  - Batch (larger prompts): input $0.25 / output $1.25, cached read $0.025 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-16
  - Status: current.
  - Two price tiers: prompts up to 100,000 tokens, and prompts over 100,000 tokens.
  - Batch cache prices are the batch input price × the documented cache multipliers (docs: caching multipliers stack with the Batch discount).
  - Cache requirements: supported; minimum prefix 512; TTL 5 min; batch stacking: explicit_prices.
  - Restriction: Prompts shorter than the minimum are silently not cached.
  - Restriction: Cache entries become available only after the first response starts.
  - Restriction: Any change to tool definitions invalidates the whole cache.

## Google Gemini

- Gemini 3.1 Pro (preview) (prompts up to 200,000 tokens): input $2.00 / output $12.00 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16
  - Prompt caching (prompts up to 200,000 tokens): no separate write rate (billed as input) / read $0.20 per 1M tokens — https://ai.google.dev/gemini-api/docs/caching — checked 2026-12-16
  - Batch (prompts up to 200,000 tokens): input $1.00 / output $6.00, cached read $0.20 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16
- Gemini 3.1 Pro (preview) (larger prompts): input $4.00 / output $18.00 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16
  - Prompt caching (larger prompts): no separate write rate (billed as input) / read $0.40 per 1M tokens — https://ai.google.dev/gemini-api/docs/caching — checked 2026-12-16
  - Batch (larger prompts): input $2.00 / output $9.00, cached read $0.40 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16
  - Status: preview.
  - The model ID carries Google's "preview" label (the models page states no section for it). Two tiers: prompts up to 200k tokens, and over 200k.
  - The pricing page copy we read was last updated 2026-10-27; re-check before launch.
  - Cache requirements: supported; minimum prefix 4096; TTL not published; batch stacking: explicit_prices.
  - Restriction: Implicit caching gives no cost-saving guarantee; the engine uses an assumed hit rate.
  - Restriction: A per-hour storage fee applies to explicit caching only; the engine assumes implicit caching.
- Gemini 3.7 Flash (through 2026-12-31): input $0.75 / output $3.75 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16
  - Prompt caching (through 2026-12-31): no separate write rate (billed as input) / read $0.075 per 1M tokens — https://ai.google.dev/gemini-api/docs/caching — checked 2026-12-16
  - Batch (through 2026-12-31): input $0.375 / output $1.875, cached read $0.0375 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16
- Gemini 3.7 Flash (from 2027-01-01): input $1.50 / output $7.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16
  - Prompt caching (from 2027-01-01): no separate write rate (billed as input) / read $0.15 per 1M tokens — https://ai.google.dev/gemini-api/docs/caching — checked 2026-12-16
  - Batch (from 2027-01-01): input $0.75 / output $3.75, cached read $0.075 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16
  - Status: unverified.
  - Introductory prices through 2026-12-31; standard prices from 2027-01-01 (both stated on Google's page).
  - The pricing-page copy listing this model carries no date, and Google's models page copy (2026-11-02) does not list gemini-3.7-flash (it lists 3.6 and 3.8 Flash). Availability is unconfirmed, so it is priced for existing workloads but never recommended.
  - Cache requirements: requirements_unverified; minimum prefix none published; TTL not published; batch stacking: unknown.
  - Restriction: The official caching page copy we could read does not list this model's minimum token count, so caching is skipped rather than assumed.
- Gemini 3.5 Flash-Lite: input $0.30 / output $2.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16
  - Prompt caching: no separate write rate (billed as input) / read $0.03 per 1M tokens — https://ai.google.dev/gemini-api/docs/caching — checked 2026-12-16
  - Batch: input $0.15 / output $1.25, cached read $0.02 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16
  - Status: current.
  - The pricing page copy we read was last updated 2026-10-27; re-check before launch.
  - Cache requirements: requirements_unverified; minimum prefix none published; TTL not published; batch stacking: unknown.
  - Restriction: The official caching page copy we could read does not list this model's minimum token count, so caching is skipped rather than assumed.

## Mistral

- Mistral Large 4: input $0.70 / output $2.10 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-16
  - Prompt caching: no separate write rate (billed as input) / read $0.07 per 1M tokens — https://docs.mistral.ai/inference/conversations/advanced/prompt-caching — checked 2026-12-16
  - Batch: not published — https://docs.mistral.ai/inference/pricing — checked 2026-12-16
  - Status: current.
  - The fetched models page shows no preview/deprecation label. A search excerpt of the same page suggested 'Public Preview'; that was not accepted as a source and is unconfirmed, so re-check before launch.
  - Mistral's batch page states a 50% discount but not which models it covers, and the pricing page lists no batch values, so batch is treated as unpublished.
  - Cache requirements: supported; minimum prefix 64; TTL not published; batch stacking: unknown.
  - Restriction: Hit rate is not guaranteed even with a matching prompt_cache_key.
  - Restriction: Docs do not say whether caching applies to batch requests.
- Mistral Small 4: input $0.15 / output $0.60 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-16
  - Prompt caching: cached-input price not published — https://docs.mistral.ai/inference/pricing — checked 2026-12-16
  - Batch: not published — https://docs.mistral.ai/inference/pricing — checked 2026-12-16
  - Status: current.
  - The pricing page text we read lists no cached-input price for this model, so caching is skipped.
  - Mistral's batch page states a 50% discount but not which models it covers, and the pricing page lists no batch values, so batch is treated as unpublished.
  - Cache requirements: supported; minimum prefix 64; TTL not published; batch stacking: unknown.
  - Restriction: Hit rate is not guaranteed even with a matching prompt_cache_key.
  - Restriction: Docs do not say whether caching applies to batch requests.
- Ministral 3 (3B): input $0.10 / output $0.10 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-16
  - Prompt caching: cached-input price not published — https://docs.mistral.ai/inference/pricing — checked 2026-12-16
  - Batch: not published — https://docs.mistral.ai/inference/pricing — checked 2026-12-16
  - Status: current.
  - The pricing page text we read lists no cached-input price for this model, so caching is skipped.
  - Mistral's batch page states a 50% discount but not which models it covers, and the pricing page lists no batch values, so batch is treated as unpublished.
  - Cache requirements: supported; minimum prefix 64; TTL not published; batch stacking: unknown.
  - Restriction: Hit rate is not guaranteed even with a matching prompt_cache_key.
  - Restriction: Docs do not say whether caching applies to batch requests.

## DeepSeek

- DeepSeek V4 Pro: input $1.32 / output $3.96 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16
  - Prompt caching: no separate write rate (billed as input) / read $0.044 per 1M tokens — https://api-docs.deepseek.com/guides/kv_cache — checked 2026-12-16
  - Batch: not published — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16
  - Status: current.
  - Peak-hour rates (the list price); off-peak is half. The engine uses peak so savings are not overstated.
  - No batch discount is published, so batch is unavailable.
  - Cache miss is billed at the standard input rate; the pricing table has no separate write rate.
  - Cache requirements: supported; minimum prefix none published; TTL not published; batch stacking: no.
  - Restriction: Best-effort cache: a 100% hit rate is not guaranteed.
  - Restriction: A prefix is not available until cache construction finishes (seconds).
- DeepSeek V4.1 Flash: input $0.30 / output $1.20 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16
  - Prompt caching: no separate write rate (billed as input) / read $0.006 per 1M tokens — https://api-docs.deepseek.com/guides/kv_cache — checked 2026-12-16
  - Batch: not published — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16
  - Status: current.
  - Peak-hour rates (the list price); off-peak is half. The engine uses peak so savings are not overstated.
  - No batch discount is published, so batch is unavailable.
  - Cache miss is billed at the standard input rate; the pricing table has no separate write rate.
  - Cache requirements: supported; minimum prefix none published; TTL not published; batch stacking: no.
  - Restriction: Best-effort cache: a 100% hit rate is not guaranteed.
  - Restriction: A prefix is not available until cache construction finishes (seconds).

## Open-weight (hosted)

- gpt-oss-120b (Groq) (prompts up to 131,072 tokens): input $0.33 / output $0.71 per 1M tokens — https://console.groq.com/docs/model/openai/gpt-oss-120b — checked 2026-12-16
  - Prompt caching (prompts up to 131,072 tokens): no separate write rate (billed as input) / read $0.17 per 1M tokens — https://console.groq.com/docs/prompt-caching — checked 2026-12-16
  - Batch (prompts up to 131,072 tokens): input $0.165 / output $0.355 per 1M tokens — https://console.groq.com/docs/prompt-caching — checked 2026-12-16
  - Status: current.
  - Prices as shown on Groq's model page (displayed as tokens per $1; read as USD per 1M tokens). Context window 131,072 tokens is stated on the page.
  - Groq's pricing page lists no per-token prices; older third-party figures ($0.15/$0.60) are out of date.
  - Batch = 50% off all tokens per the caching docs; cached tokens get no extra batch discount.
  - Cache requirements: supported; minimum prefix 1024; TTL 120 min; batch stacking: no.
  - Restriction: Docs give the minimum only as a 128-1024 range; the upper bound is used.
- Llama 3.3 70B (Together): **no official price found** — https://docs.together.ai/docs/serverless/models.md — checked 2026-12-16
  - Status: unverified. Unpriced; never recommended; a workload line using it cannot be costed.
- gpt-oss-20b (Groq) (prompts up to 131,072 tokens): input $0.17 / output $0.36 per 1M tokens — https://console.groq.com/docs/model/openai/gpt-oss-20b — checked 2026-12-16
  - Prompt caching (prompts up to 131,072 tokens): no separate write rate (billed as input) / read $0.09 per 1M tokens — https://console.groq.com/docs/prompt-caching — checked 2026-12-16
  - Batch (prompts up to 131,072 tokens): input $0.085 / output $0.18 per 1M tokens — https://console.groq.com/docs/prompt-caching — checked 2026-12-16
  - Status: current.
  - Prices as shown on Groq's model page. Context window 131,072 tokens is stated on the page.
  - Batch = 50% off all tokens per the caching docs; cached tokens get no extra batch discount.
  - Cache requirements: supported; minimum prefix 1024; TTL 120 min; batch stacking: no.
  - Restriction: Docs give the minimum only as a 128-1024 range; the upper bound is used.

## Source pages

Every URL used by the engine:

- https://ai.google.dev/gemini-api/docs/caching — Gemini API context caching
- https://ai.google.dev/gemini-api/docs/pricing — Gemini API pricing
- https://api-docs.deepseek.com/guides/kv_cache — DeepSeek context caching
- https://api-docs.deepseek.com/quick_start/pricing — DeepSeek models and pricing
- https://console.groq.com/docs/model/openai/gpt-oss-120b — Groq gpt-oss-120b model page
- https://console.groq.com/docs/model/openai/gpt-oss-20b — Groq gpt-oss-20b model page
- https://console.groq.com/docs/prompt-caching — Groq prompt caching
- https://developers.openai.com/api/docs/guides/prompt-caching — OpenAI prompt caching guide
- https://developers.openai.com/api/docs/pricing — OpenAI API pricing
- https://docs.mistral.ai/inference/batch-processing — Mistral batch processing
- https://docs.mistral.ai/inference/conversations/advanced/prompt-caching — Mistral prompt caching
- https://docs.mistral.ai/inference/pricing — Mistral API pricing
- https://docs.mistral.ai/models.md — Mistral models overview
- https://docs.together.ai/docs/serverless/models.md — Together serverless models
- https://platform.claude.com/docs/en/about-claude/pricing — Anthropic pricing
- https://platform.claude.com/docs/en/build-with-claude/prompt-caching — Anthropic prompt caching

## Known gaps and cautions

- **Together / Llama 3.3 70B Turbo:** not in Together's official serverless models table; unpriced. The open-weight "mid" slot therefore has no priced model.
- **Gemini 3.7 Flash price change:** introductory prices end 2026-12-31 and rise on 2027-01-01. The engine selects the price by a configurable pricing date (`asOf`).
- **Gemini 3.7 Flash and 3.5 Flash-Lite caching:** a cached price is listed, but both are absent from the caching page's minimum-token table, so caching is skipped for them.
- **Mistral Small 4 / Ministral 3B caching:** no cached-input price in the pricing text we could read, so caching is skipped.
- **Mistral batch:** Mistral's batch page states a 50% discount but not which models it covers, and its pricing table shows no batch values, so batch is unpublished (null) for all three Mistral models.
- **Mistral Large 4:** the fetched models page shows no status label (status current). A search excerpt suggested "Public Preview"; it was not accepted as a source. Re-check before launch.
- **Gemini 3.7 Flash availability:** priced from an undated copy of Google's pricing page, but Google's models page copy (2026-11-02) does not list it and instead lists Gemini 3.6 Flash and 3.8 Flash. Status is unverified: existing workloads on it can be priced, but it is never recommended or given the assumed Meterline discount. The catalog's Google mid-tier model likely needs replacing (see next steps).
- **Groq:** the older $0.15/$0.60 gpt-oss-120b prices seen in third-party coverage are out of date; the model page now shows the figures above. Groq's own pricing page lists no per-token prices.
- **OpenAI:** long-context (over 272,000 tokens) rates were not captured; larger prompts are unpriced rather than guessed.
- **DeepSeek:** peak-hour rates are used. Off-peak is half; savings are not assumed from it.
- **Not modelled:** Anthropic 1-hour cache TTL, OpenAI 12-hour cache TTL, regional-inference surcharges, priority/fast tiers, data-residency pricing.
