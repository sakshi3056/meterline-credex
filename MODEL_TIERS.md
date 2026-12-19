# MODEL_TIERS.md

How the engine decides which models may replace which, per task type. Source of truth in code: `MIN_TIER` and `DEFAULT_EASY_SHARE_BP` in `src/lib/engine/config.ts`.

## Honest status

- **Tier placement per model** (flagship / mid / small) follows each provider's own naming and price ladder, with the provider page linked below. This is provider documentation, not a benchmark.
- **The minimum tier per task type and quality requirement is judgment.** No public benchmark is cited for it yet. A benchmark-backed review of these thresholds is an open item before launch; until then the thresholds are deliberately conservative and the UI must label recommendations as estimates.
- No benchmark claim appears anywhere in this file or the engine.

## 1. Model tiers (cross-provider assumption: same tier name = comparable capability class)

| Tier     | Models in the catalog                                                                                                             |
| -------- | --------------------------------------------------------------------------------------------------------------------------------- |
| flagship | GPT-6.3 Astra, Claude Fable 5.2, Claude Opus 5.5, Gemini 3.1 Pro (preview), Mistral Large 4, DeepSeek V4 Pro, gpt-oss-120b (Groq) |
| mid      | GPT-6.2 Sol, Claude Sonnet 5.5, Gemini 3.7 Flash (unverified), Mistral Small 4, Llama 3.3 70B (Together, unpriced)                |
| small    | GPT-6 Luna, Claude Haiku 5.5, Gemini 3.5 Flash-Lite, Ministral 3 (3B), DeepSeek V4.1 Flash, gpt-oss-20b (Groq)                    |

Judgment calls in the table:

- **Anthropic has two flagship entries** (Fable 5.2 and Opus 5.5) so Opus users can select their real model.
- **DeepSeek has no mid tier**: its docs list only V4 Pro and V4.1 Flash.
- **gpt-oss-120b is placed flagship** because Groq's own model page describes it as a flagship open-weight model; that is a provider's self-description, not an independent comparison to the closed flagships.
- **Gemini 3.1 Pro is a preview model** and is excluded as a recommendation target by default.
- **Gemini 3.7 Flash is unverified** (not on Google's models page copy, which lists 3.6 and 3.8 Flash): priced for existing workloads, never recommended. Google's mid slot therefore has no recommendable model until the catalog is updated.
- **Llama 3.3 70B (Together)** has no official price, so it is never recommended.

Provider pages for placements: [OpenAI models](https://developers.openai.com/api/docs/models), [OpenAI pricing](https://developers.openai.com/api/docs/pricing), [Anthropic models](https://platform.claude.com/docs/en/models/overview), [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing), [Gemini models](https://ai.google.dev/gemini-api/docs/models), [Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing), [Mistral models](https://docs.mistral.ai/models), [DeepSeek pricing](https://api-docs.deepseek.com/quick_start/pricing), [Groq gpt-oss-120b](https://console.groq.com/docs/model/openai/gpt-oss-120b), [Groq gpt-oss-20b](https://console.groq.com/docs/model/openai/gpt-oss-20b).

## 2. Minimum tier for a whole-line move, per task and quality requirement

A model is a valid target only if its tier is at or above the cell. "Must stay frontier" allows only flagship models.

| Task type                   | must_stay_frontier | good_enough | cheapest_that_works |
| --------------------------- | ------------------ | ----------- | ------------------- |
| Chat                        | flagship           | mid         | small               |
| Classification / extraction | flagship           | small       | small               |
| Summarisation               | flagship           | mid         | small               |
| Code generation             | flagship           | mid         | mid                 |
| RAG / Q&A                   | flagship           | mid         | small               |
| Agentic / multi-step        | flagship           | flagship    | mid                 |

Reasoning (judgment): classification and extraction are short, constrained outputs where small models are commonly adequate, so small is allowed even for "good enough". Agentic work chains many steps, so one weak step compounds; it stays on flagship unless the user asks for the cheapest option that works, and then needs at least mid. Code generation needs at least mid because errors are costly to detect. These are starting thresholds to be validated against public benchmarks, not measured facts.

## 3. Routing: the assumed "easy request" share

Routing sends a share of requests to small models and keeps the rest on the current model. The share is an **assumption**, not a measurement. Defaults (basis points of requests):

| Task type                   | good_enough | cheapest_that_works |
| --------------------------- | ----------- | ------------------- |
| Chat                        | 40%         | 60%                 |
| Classification / extraction | 0%          | 0%                  |
| Summarisation               | 30%         | 50%                 |
| Code generation             | 15%         | 30%                 |
| RAG / Q&A                   | 30%         | 50%                 |
| Agentic / multi-step        | 0%          | 0%                  |

`must_stay_frontier` is always 0%. Classification is 0% because its minimum tier is already small, so moving the whole line dominates partial routing. Agentic is 0% because splitting a multi-step chain across models adds failure modes. The routed share is split across at most two of the cheapest eligible models (default 50/50); the split must sum to 100% and is configurable. The easy-request classifier itself is not built here; the result states the split as an assumption.

## 4. Choosing between Stay, Downgrade and Partial Routing

Each line gets exactly one plan, so no request is counted by two levers.

1. Build candidates: Stay; one Downgrade per quality-eligible model that is cheaper at list price; one Partial Routing plan if the easy share is above 0.
2. Price every candidate through the same pipeline (list price, caching, batch, capacity) under identical assumptions.
3. Pick the lowest final monthly cost.
4. Ties: prefer the smaller change (Stay, then Routing, then Downgrade), then fewer models, then the lexicographically smaller model-id list.
