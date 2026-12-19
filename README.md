# Meterline LLM Cost Optimizer

Meterline is a fictional company that sells discounted committed-use LLM API capacity; this is its free lead-generation tool. Engineers and founders describe their LLM workload in plain English (or fill a form) and get a deterministic, source-backed estimate of what cheaper models, prompt caching, batch pricing, routing and committed capacity would save. Reports can be emailed and shared by public link.

- **Live demo:** `PENDING — add the deployed URL here once deployed (see DEPLOYMENT.md)`
- **Demo video:** `PENDING — add the video link here`
- **Repository:** `PENDING — add the public GitHub URL here`

## Screenshots

`PENDING — add at least 3 real screenshots to docs/screenshots/ and link them here.` Suggested: landing page, results page with the lever chart, public report page. No screenshots are committed yet.

## Quick start

Requires Node.js 22 and npm.

```bash
npm ci
cp .env.example .env.local     # PowerShell: Copy-Item .env.example .env.local
npm run dev                    # http://localhost:3000
```

Without any keys the form, cost engine and results page work. AI intake needs `OPENAI_API_KEY`; saving leads, sharing reports and the durable spend cap need Supabase; confirmation email needs Resend.

Checks (the same ones CI runs on every push to `main` and on pull requests):

```bash
npm run format:check && npm run lint && npm run typecheck && npm test && npm run build
npm run smoke:reports          # after build: real HTTP statuses for /r/[id] against a mock database
```

## Deploy

Step-by-step, beginner-friendly instructions for Vercel, Supabase, Resend and OpenAI are in [DEPLOYMENT.md](DEPLOYMENT.md). In short: run `supabase/migrations/0001_phase5.sql` then `supabase/migrations/0002_reports.sql` in the Supabase SQL editor, set the environment variables below in the host, and set `NEXT_PUBLIC_SITE_URL` to the final URL.

## Environment variables

All are server-only except `NEXT_PUBLIC_SITE_URL`. Never commit `.env.local`.

| Variable                                                                         | Needed for                                                          | Notes                                                  |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------ |
| `NEXT_PUBLIC_SITE_URL`                                                           | absolute links, sitemap, emails, share cards                        | Deployed URL, no trailing slash                        |
| `OPENAI_API_KEY`                                                                 | AI intake                                                           | Without it the manual form still works                 |
| `OPENAI_INTAKE_MODEL`, `OPENAI_INTAKE_REASONING_EFFORT`, `INTAKE_DAILY_CALL_CAP` | optional                                                            | See `.env.example`                                     |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`                                      | leads, shareable reports, durable rate limits, the $5/day spend cap | Service-role key bypasses RLS: server only             |
| `RESEND_API_KEY`, `EMAIL_FROM`                                                   | confirmation email                                                  | Sender domain must be verified in Resend               |
| `LLM_DAILY_BUDGET_USD`                                                           | optional                                                            | Lowers the daily LLM budget; clamped to a maximum of 5 |
| `RATE_LIMIT_SALT`                                                                | optional                                                            | Secret salt for hashed rate-limit keys                 |

## Decisions (trade-offs and why)

1. **Deterministic engine, LLM only for intake.** Recommendations must be auditable and repeatable, and results then cost nothing per view. The price: the LLM cannot reason about unusual workloads, so unusual cases fall to the user's own edits.
2. **Integer micro-dollar BigInt money.** No floating-point drift, and savings reconcile exactly across levers. The price: formatting and tests need bigint handling.
3. **One traffic allocation per line, one winning plan.** Downgrade and routing can never claim the same requests, which prevents double counting. The price: only one routing plan (cheapest eligible targets, default 50/50) is evaluated, not every possible split.
4. **Spend cap by worst-case reservation, not metering.** Before each LLM call the worst-case cost is reserved against a $5/day Postgres budget, so spend can never exceed the cap even if a bug or abuse hits. The price: the cap is conservative, so fewer calls fit than $5 would actually buy.
5. **Prices only where an official page states them; otherwise unpriced.** Together's Llama and Gemini 3.7 Flash are not recommended rather than guessed. The price: some catalog entries cannot be recommended and the Google mid-tier is incomplete until verified.
6. **Immutable public report snapshots with random ids.** Reports show the prices of the day they were made and contain no private data by construction. The price: no revoke or edit, and the proxy's status check adds a second database read.

More detail: [ARCHITECTURE.md](ARCHITECTURE.md), [SECURITY.md](SECURITY.md), [MODEL_TIERS.md](MODEL_TIERS.md), [PRICING_SOURCES.md](PRICING_SOURCES.md), [PROMPTS.md](PROMPTS.md), [TESTS.md](TESTS.md), [GTM.md](GTM.md), [UNIT_ECONOMICS.md](UNIT_ECONOMICS.md), [METRICS.md](METRICS.md), [LANDING_COPY.md](LANDING_COPY.md), [CUSTOMER_CONVERSATIONS.md](CUSTOMER_CONVERSATIONS.md), [BUILD_LOG.md](BUILD_LOG.md), [RETRO.md](RETRO.md), [SUBMISSION_CHECKLIST.md](SUBMISSION_CHECKLIST.md).

## Known limitations

No live Supabase, Resend or OpenAI call has been made from this repository yet. Tier thresholds and routing/caching assumptions are labelled judgment. Together Llama is unpriced and Gemini 3.7 Flash is unverified. See `SECURITY.md` and `PRICING_SOURCES.md`.
