# ARCHITECTURE.md

Meterline is a Next.js 16 App Router app (TypeScript strict, Tailwind v4, Zod 4) with Supabase (Postgres), Resend and OpenAI behind server-only code. It turns a plain-English or form-entered LLM workload into a deterministic, source-backed savings report that can be emailed and shared by public link.

## Data flow

```
form / AI intake (OpenAI, server only)  ->  Zod validation  ->  WorkloadLine[]
WorkloadLine[] + EngineConfig(asOf)      ->  runEngine()      ->  WorkloadResult
                                              (pure, no LLM, no clock, no network)
```

The LLM only turns free text into draft workload lines, which are validated like manual input. All money comes from `src/lib/engine`, which never calls a model.

## System diagram

```mermaid
flowchart LR
  V[Visitor browser<br/>form state in localStorage] -->|description text| IN[/api/intake/]
  IN -->|1 rate limit + worst-case spend reservation| Q[(Supabase<br/>usage_counters)]
  IN -->|2 strict JSON schema, max 2,500 output tokens| OAI[OpenAI]
  IN -->|validated draft lines| V
  V -->|reviewed WorkloadLine[]| ENG[Cost engine<br/>pure TypeScript, no network, no LLM]
  ENG -->|WorkloadResult| UI[Results dashboard]
  UI -->|email + lines| L[/api/leads/]
  UI -->|lines| R[/api/reports/]
  L --> Q
  L -->|upsert lead| DB[(Supabase<br/>leads, reports)]
  L -->|confirmation email| RS[Resend]
  R -->|public-safe snapshot, random id| DB
  P[proxy.ts<br/>404 / 503 / pass] --> RP[/r/id page + OG/Twitter image/]
  RP -->|read snapshot| DB
```

## End-to-end data flow (plain English to final report)

1. **Describe.** The visitor types a description (max 2,000 characters) or fills the form. Form state persists in `localStorage`.
2. **Extract.** `POST /api/intake` checks the body cap and per-IP limit, reserves the call's worst-case dollar cost against the global $5/day budget, then calls OpenAI with a strict JSON schema. The reply is parsed with Zod; unknown model ids and out-of-range values are rejected or nulled. Any failure returns a typed reason and the UI falls back to the manual form.
3. **Review.** Extracted fields land in the editable form. Inferred values carry an "Inferred" badge and missing ones "Needs input". Nothing is priced until the visitor continues.
4. **Calculate.** `analyzeWorkload` runs the pure engine on the validated lines and today's date. Output is a `WorkloadResult` in integer micro-dollars (BigInt).
5. **Display.** `buildDashboard` converts the result to display strings; the page shows headline numbers, per-line breakdown, top-3 options, lever chart, Meterline callout above $1,000/month savings, an honest "already efficient" state below $50, and the assumptions.
6. **Save and share.** After seeing results the visitor may email the report (`/api/leads`: validate, rate-limit, store, send via Resend) or create a public link (`/api/reports`: relabel lines, rebuild the snapshot server-side, store under a random 128-bit id). Public pages and card images read only that snapshot.

## Why this stack

- **Next.js (App Router) + TypeScript strict:** one codebase for the pages and the server routes that must hold secrets; typed end to end with shared Zod schemas, so the browser and the API validate identically. Server components render the public report and Open Graph images without extra infrastructure.
- **Tailwind v4:** small, consistent design system without a component-kit dependency.
- **Zod:** one schema validates form input, LLM output, and API bodies.
- **Supabase (Postgres):** a real relational store with row-level security and an atomic SQL function for quotas, which makes rate limits and the spend cap correct across serverless instances. Accessed over its REST API with `fetch` to avoid an SDK dependency.
- **Resend:** transactional email with an idempotency key and a simple HTTP API.
- **Vitest:** fast TypeScript-native unit tests (264).
- **No chart library:** lever contributions are accessible CSS bars.

## How LLM cost and latency are bounded

- The LLM is used **only** for intake. Pricing, recommendations and reports are deterministic code, so results cost nothing per view and are reproducible.
- **Input bounds:** 2,000 characters, 8 KB body.
- **Output bound:** `max_completion_tokens` = 2,500, small default model, 20-second timeout.
- **Per-visitor bound:** 10 intake calls per IP per hour.
- **Hard dollar bound:** before each call the server reserves the worst-case cost (every input byte priced as a token plus the full output allowance, at official prices) against a global $5 per UTC day budget kept in Postgres. If it does not fit, no call is made. Budget cannot be configured above $5. If the store is unreachable, intake fails closed. See `SECURITY.md`.
- **Latency:** one bounded LLM call (timeout 20 s); the engine runs locally in milliseconds; the manual form has zero LLM latency.

## What I would change to handle 10,000 reports a day

10,000/day is about 0.12 requests per second on average, so the app server is not the problem; the weak points are shared state, the LLM budget and email.

- **Quotas:** each request now makes 1–3 Postgres RPCs. Move counters to Redis (Upstash) or the edge WAF, keeping Postgres as the durable audit.
- **Report reads:** reports are immutable, so cache them at the CDN (`Cache-Control: s-maxage`) and in the proxy instead of two database reads per view; pre-render and cache Open Graph images.
- **Database:** add connection pooling (Supavisor), an index on `leads(email)` and `reports(created_at)`, a retention policy and a delete-my-report flow, and move old snapshots to cheaper storage.
- **Email:** send through a queue with retries and an outbox table instead of inline calls; add bounce/complaint handling and double opt-in.
- **LLM:** the $5/day cap would block intake after roughly 2,000 calls, so a real launch needs a raised, funded budget with per-account quotas, response caching for repeated descriptions, and metered (not just reserved) spend.
- **Abuse:** add CAPTCHA/Turnstile and move IP-based limits to the edge.
- **Observability:** structured logs, error tracking, and alerts on budget exhaustion and failed sends.

## Layout

| Path                         | Role                                                                                      |
| ---------------------------- | ----------------------------------------------------------------------------------------- |
| `src/lib/catalog/`           | Providers, models, tiers, task types, quality levels (no prices)                          |
| `src/lib/pricing/data.ts`    | Official prices, cache specs, sources, dates (every value traced in `PRICING_SOURCES.md`) |
| `src/lib/pricing/resolve.ts` | Picks the price sheet for a pricing date and prompt size                                  |
| `src/lib/pricing/money.ts`   | Integer micro-dollar math, one rounding rule                                              |
| `src/lib/engine/config.ts`   | Every assumption: tiers, easy shares, cache assumptions, Meterline offer                  |
| `src/lib/engine/segment.ts`  | Prices one model's traffic through caching, batch and capacity                            |
| `src/lib/engine/engine.ts`   | Plan generation, deterministic selection, lever accounting                                |

## Engine rules

**Money.** Prices are integer micro-dollars per 1M tokens (`usd("0.0625")` = 62,500). Costs are BigInt, rounded half-up once per cost component. No floats touch money.

**Pricing date.** `EngineConfig.asOf` (YYYY-MM-DD) is required; the engine never reads a clock. Each model has dated price windows (Gemini 3.7 Flash changes on 2027-01-01) and prompt-size tiers (Haiku 5.5 at 100K, Gemini 3.1 Pro at 200K). A prompt larger than every published tier is unpriced, not priced at a lower tier. Unverified prices are `null`/absent and never substituted.

**One traffic allocation per line.** Before any lever is priced, a plan fixes how the line's requests are split across models (basis points summing to 10,000, largest-remainder rounding) and then into realtime and batch. Each request is in exactly one segment, so levers cannot claim the same request.

**Plans and choice.** Candidates per line: Stay; Downgrade to one quality-eligible cheaper model; and one Partial Routing plan. All are priced through the same pipeline, and the lowest final cost wins. Ties: Stay, then Routing, then Downgrade, then fewer models, then lexicographic model ids. A switch that raises list-price cost is rejected.

**Quality.** A whole-line move needs a model whose tier meets `MIN_TIER[task][quality]` (see `MODEL_TIERS.md`). "Must stay frontier" allows only flagship models. Preview, deprecated and unverified models are never targets (preview can be enabled in config).

**Routing.** The assumed easy share (e.g. chat, "good enough": 40%) goes to the cheapest eligible models, split by configurable weights (default 50/50 across at most two). The shares are assumptions, stated in results; there is no public dataset for an easy-request share. Routing is off for must-stay-frontier, agentic and classification lines.

**Pipeline and reconciliation.** Baseline, then routing/downgrade, then caching, then batch, then committed capacity. Each lever's saving is the spend entering it minus the spend leaving it, so savings sum to baseline minus final exactly, and skipped levers record a reason.

**Caching.** Cache reads, writes and uncached input are priced separately; output is never cached. Applied only when the repeated prefix meets the provider minimum, a cached price (and write price) is published, and the cache is cheaper. With a published TTL, traffic is assumed evenly spread: one cache write per TTL window, reads for the rest, capped at 90%; fewer than two requests per window means no caching. With no TTL, a 50% hit rate is assumed with no writes. Gemini 3.7 Flash and 3.5 Flash-Lite are skipped because their minimums are not published. Batch traffic is cached only where the provider lists batch cache prices (Anthropic, OpenAI, Gemini).

**Batch.** Uses only published batch prices. Mistral and DeepSeek publish none, so it is skipped for them.

**Meterline committed capacity (assumed, not a provider price).** A flat 20% off the remaining spend after the other levers, applied once, only to realtime traffic on current-status models from the covered providers. Excluded: preview, deprecated and unverified models, and batch traffic (already discounted by the provider). Reported in its own field (`meterlineAssumedSavings`) apart from provider-priced savings.

## Security and limits (intake)

OpenAI key is server-only (`src/lib/server`), never in the client bundle (a test enforces the boundary). `/api/intake` has a body cap, 2,000-character input limit, a durable per-IP limiter, a durable $5/day spend reservation (Phase 5) and a per-instance daily call cap. See `SECURITY.md`.

## Known limitations

See "Known gaps and cautions" in `PRICING_SOURCES.md`. Main ones: no priced Together/Llama model, Gemini 3.7 Flash unverified (catalog needs a current Google mid-tier model), tier thresholds are judgment rather than benchmark-backed, and routing/cache-hit assumptions are defaults to be shown to users.

## Phase 4: results dashboard

- `/analyze/results` (client component) reads the saved form from the existing store, validates with the shared Zod schema, and calls `analyzeWorkload` (`src/lib/results/analyze.ts`), the only UI entry to `runEngine`. The pricing date is the viewer's local date, read in a lazy state initializer after the client snapshot exists (never during prerender).
- `src/lib/results/view-model.ts` converts a `WorkloadResult` to display strings and chart widths. Dollar figures are read from the engine result; `format.ts` formats bigint micro-dollars with integer math only (half-up), so no precision is lost.
- Modes: `unpriced`, `efficient` (savings under $50 or no line changes model), `standard`, `meterline` (savings over $1,000/month). Provider-priced savings and the assumed Meterline 20% are always shown separately.
- Price-drop alerts are an offer only; sign-up and storage are Phase 5.
- Limitations: bars are CSS (no chart dependency); the pricing date is client-local, so results are not shareable yet.

## Phase 5: backend and lead capture

- Database: Supabase Postgres over PostgREST with `fetch` (no SDK dependency). Schema and the atomic `consume_quota` function are in `supabase/migrations/0001_phase5.sql`.
- `POST /api/leads` validates (`src/lib/schemas/lead.ts`), rate-limits per hashed IP and per hashed email, recomputes the snapshot with the engine, upserts on (email, intent), then emails via Resend. `GET/POST /api/unsubscribe` handles opt-out.
- `/api/intake` now uses the same durable quota store and a worst-case spend reservation (`src/lib/server/spend.ts`) capped at $5/UTC day.
- UI: `LeadForm` on the results page (report intent, with a call opt-in above $1,000 savings) and as the price-drop alert signup in the efficient state.
- Details, limits and failure modes: `SECURITY.md`.

## Phase 6: shareable reports

- `POST /api/reports` builds a public-safe snapshot (`buildSnapshot`: labels and ids replaced, engine run, view-model produced by the same `buildDashboard` used on the private results page) and stores it in `reports` (`supabase/migrations/0002_reports.sql`) under a random 128-bit id.
- `/r/[id]` renders the stored snapshot with the existing headline, lever chart, breakdown and assumptions components in a read-only `PublicReport`. Next.js always streams the prerendered shell with a 200, and `instant = false` does not change that, so the HTTP status is decided in `src/proxy.ts` (404 malformed/missing, 503 outage, otherwise continue).
- `opengraph-image` / `twitter-image` generate a 1200x630 PNG with the savings figure via `next/og`; `generateMetadata` sets Open Graph and Twitter `summary_large_image` tags.
- `src/proxy.ts` looks the report up once per request (a second read happens in the page) and returns 404/503 before streaming starts.
- The results page has a `SharePanel`; lead emails link to the report when one exists (`leads.report_id`, private).
