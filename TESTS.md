# TESTS.md

All tests are Vitest. Run everything: `npm test`. One file: `npx vitest run src/lib/engine/engine.test.ts`. Watch mode: `npm run test:watch`.

Last full run (2026-12-19): **273 tests in 26 files, all passing, none skipped.** Re-run `npm test` to confirm; this number is not updated automatically.

## Every test file

| File                                        |   Tests | Covers                                                                                                                                                                                                                                                           |
| ------------------------------------------- | ------: | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/engine/engine.test.ts`             |      40 | Cost engine: baseline formula, caching (read/write split, skips), batch (+cache stacking), routing split, Meterline 20% (once, separate), quality eligibility, deterministic plan choice, price-date windows, unpriced lines, reconciliation, no double counting |
| `src/lib/pricing/pricing.test.ts`           |      19 | Money math (micro-dollars, half-up), price-sheet resolution by date and prompt size, data integrity, PRICING_SOURCES.md and MODEL_TIERS.md stay in sync with code                                                                                                |
| `src/lib/server/intake/extract.test.ts`     |      18 | LLM output handling: validated lines, strict json_schema request, key only in header, injection break-out, not_configured / upstream_error / timeout / invalid JSON / no_workload, never throws                                                                  |
| `src/lib/schemas/intake.test.ts`            |      11 | LLM output validation: schema accepts well-formed output with nulls, rejects bad enums/types/missing keys/unknown fields/>10 lines, nulls unknown model ids, strict JSON Schema shape                                                                            |
| `src/lib/workload/intake-mapping.test.ts`   |       9 | Maps validated LLM output to form drafts, inferred-field badges, never invents volumes                                                                                                                                                                           |
| `src/lib/server/intake/prompts-doc.test.ts` |       7 | PROMPTS.md matches the prompt and schema used in code                                                                                                                                                                                                            |
| `src/app/api/intake/route.test.ts`          |      15 | Intake route: limits, failure reasons, $5/day dollar budget across many IPs, fail-closed without a store, content-type check                                                                                                                                     |
| `src/lib/server/limits.test.ts`             |       7 | Per-instance rate limiter, daily call cap, client IP parsing                                                                                                                                                                                                     |
| `src/lib/workload/draft.test.ts`            |      10 | Form drafts: validation per field, error messages, line limits                                                                                                                                                                                                   |
| `src/lib/workload/persistence.test.ts`      |       4 | Form state persists across reloads; corrupt storage handled                                                                                                                                                                                                      |
| `src/lib/schemas/workload.test.ts`          |       9 | Workload line schema: ranges, percentages, enums                                                                                                                                                                                                                 |
| `src/lib/catalog/models.test.ts`            |       6 | Catalog coverage: providers, tiers, unique ids                                                                                                                                                                                                                   |
| `src/lib/env.test.ts`                       |       2 | Blank env vars count as unset                                                                                                                                                                                                                                    |
| `src/test/boundary.test.ts`                 |       4 | Client code never imports server modules or reads process.env (secrets stay server-side)                                                                                                                                                                         |
| `src/lib/results/results.test.ts`           |      20 | Dashboard view-model: bigint formatting beyond 2^53, bp formatting, engine parity, reconciliation, mode thresholds ($1,000 / $50 / unpriced)                                                                                                                     |
| `src/components/results/results.test.tsx`   |       9 | Results components render: headline, lever chart, breakdown, callout, alerts offer, assumptions, lead form, share panel, skeleton                                                                                                                                |
| `src/app/api/leads/route.test.ts`           |      16 | Lead capture: store, email, truthful emailSent, validation, honeypot, consent, rate limits, DB/quota failures, report link, no private data in reports                                                                                                           |
| `src/lib/server/phase5.test.ts`             |      17 | Quota stores (memory, Supabase), buckets/hashing, $5/day cap math, email templates, Resend client                                                                                                                                                                |
| `src/app/api/unsubscribe/route.test.ts`     |       4 | Unsubscribe: GET changes nothing, token validation, POST records, honest failures                                                                                                                                                                                |
| `src/lib/results/lead-client.test.ts`       |       5 | Lead form client validation and response handling                                                                                                                                                                                                                |
| `src/lib/results/share-client.test.ts`      |       3 | Share-link client: never reports success without a valid id                                                                                                                                                                                                      |
| `src/lib/server/reports.test.ts`            |      11 | Report ids (entropy, validation), sanitising labels, snapshots, storage reads and outage handling                                                                                                                                                                |
| `src/app/api/reports/route.test.ts`         |       6 | Report creation API: public-safe storage, unique ids, 400/413/422/429/503                                                                                                                                                                                        |
| `src/app/r/[id]/report-page.test.tsx`       |       7 | Public report page: rendering, privacy, notFound, outage, metadata (OG/Twitter, noindex), PNG images                                                                                                                                                             |
| `src/lib/landing-copy-doc.test.ts`          |       3 | `LANDING_COPY.md` matches the landing page: hero within 10/25 words, mocked social proof label, FAQ identical                                                                                                                                                    |
| `src/proxy.test.ts`                         |       5 | HTTP status for /r: 404 malformed/missing, 503 outage, pass-through                                                                                                                                                                                              |
| **Total**                                   | **267** |                                                                                                                                                                                                                                                                  |

## Assignment minimums

**Cost engine (5+ required) — `engine.test.ts` and `pricing.test.ts`, 59 tests.** Key ones:

- _Baseline_ equals tokens / 1M x price (40,000 requests x 1,500 in / 400 out on GPT-6.3 Astra = $1,120.00 exactly).
- **_Levers are not double-counted_ (required):** "sums lever savings to exactly baseline minus final, for 400 varied lines" (seeded generator; each lever's before equals the previous after, none negative); "gives every request to exactly one segment and one plan"; "credits caching only to traffic that stays on the cached model" (caching on a model you replace earns nothing); downgrade and routing never both apply to the same requests.
- _Caching:_ hand-computed $734.00 case with separate read and write prices; skipped when below the provider's minimum prefix, traffic too sparse for the TTL, or cache price unpublished.
- _Batch:_ stacks with caching only where the provider publishes batch cache prices ($367.00 hand-computed); skipped where no batch price exists.
- _Meterline 20%:_ applied once ($734.00 -> $587.20), excluded for preview, unverified and batch traffic, reported apart from provider-priced savings.
- _Dates:_ Gemini 3.7 Flash baseline doubles exactly on 2027-01-01.

**LLM output validation (2+ required) — `extract.test.ts` (18), `intake.test.ts` (11), `intake-mapping.test.ts` (9).** Model output must pass a strict Zod schema: bad enums, wrong types, missing keys, unknown fields, more than 10 lines and unknown model ids are rejected or nulled; timeouts, upstream errors and invalid JSON return typed failures that route the user to the manual form.

## Production HTTP smoke test (not part of `npm test`)

`npm run build && npm run smoke:reports` runs `scripts/smoke-reports.mjs`: it starts a mock PostgREST and `next start` and asserts real HTTP statuses (existing report page and images 200; valid-format missing report 404; malformed ids 404; storage outage 503; recovery 200; no private label in the page). It uses a mock database, so it does not prove live Supabase works.

## Not covered

- Live Supabase, Resend and OpenAI calls (all tested with mocked `fetch`; verify after deployment using `DEPLOYMENT.md`).
- Browser interaction and visual rendering: components are tested by server rendering. There is no end-to-end browser suite.
- Lighthouse is run manually (see `SUBMISSION_CHECKLIST.md`); it is not automated in CI.
