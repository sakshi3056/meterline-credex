# BUILD_LOG.md

**Honesty notes.** This log was written from the project history and file evidence, not from a timer. Hours are not recorded anywhere, so every `Hours worked` is `TODO` and must be filled in by the person who did the work. The day split for Days 1–2 is reconstructed and marked `CONFIRM`. As of 2026-12-18, the repository history contains exactly one commit (the `create-next-app` scaffold, 2026-12-15); the work below has **not** been committed yet, so these entries cannot yet be compared with git, and nothing has been or will be backdated. Day 5 holds only what is evidenced so far and Day 6 is an unwritten placeholder. If you take a day off, write the entry anyway with `Hours worked: 0` and a one-line reason (assignment rule).

Window assumption: the assignment deadline is 2026-12-21 11:59 PM IST, six days after release, so Day 1 is taken as 2026-12-15 and Day 6 as 2026-12-20. Confirm against your assignment email.

## Day 1 — 2026-12-15

**Hours worked:** TODO (not recorded)
**Shipped today:** CONFIRM. The repository was scaffolded with `create-next-app` (the only commit, 2026-12-15 17:38 +0530). Per the project history Phase 1 (foundation, design system, landing page, the Trimline-to-Meterline rename) and Phase 2 (workload form with persistence, AI intake via OpenAI structured output, `PROMPTS.md`, 97 tests) were built before the pricing verification dated 2026-12-16; which of them fell on Day 1 is not recorded.
**Learned:** TODO (your own words)
**Stuck on:** TODO. Known from history: a Windows 11 test run found four issues that were fixed afterwards (Day 1 or 2: CONFIRM).
**Tomorrow:** Cost engine and official price verification.

## Day 2 — 2026-12-16

**Hours worked:** TODO (not recorded)
**Shipped today:** CONFIRM. Official provider prices, cache and batch rules were fetched and verified on this date (`checkedOn` 2026-12-16 in `src/lib/pricing/data.ts`, `PRICING_SOURCES.md`). Phase 3 engine design: integer micro-dollar BigInt money, one traffic allocation per line, lever order, Meterline 20% kept separate.
**Learned:** Search snippets were not reliable for prices and model status: Mistral's batch discount and Mistral Large 4's "preview" label did not hold up against the official pages, so those were corrected to `null` and `current`; Gemini 3.7 Flash was not on the models page and was set to `unverified`.
**Stuck on:** Together's Llama 3.3 70B has no official serverless price, so it stays unpriced. Several provider pages rate-limited or returned errors during fetching.
**Tomorrow:** Finish and test the engine, then the results page.

## Day 3 — 2026-12-17

**Hours worked:** TODO (the working sessions ran from about 09:51 to 20:05 IST; actual hours not recorded)
**Shipped today:** Phase 3 was reported complete (engine, 156 tests, `ARCHITECTURE.md`, `TESTS.md`) before the first Day 3 session message at 09:51 IST, so it may belong to Day 2 (CONFIRM). Phase 4 results dashboard (headline numbers, per-line breakdown, top-3 options, lever chart, Meterline callout over $1,000, honest low-savings state, assumptions). Phase 5 lead capture (Supabase persistence, Resend email, validation, honeypot, consent, rate limits, the $5/day worst-case spend reservation, unsubscribe). Phase 6 shareable reports (random 128-bit ids, privacy-stripped snapshots, OG/Twitter images, `/r/[id]`), then a fix for a soft 404 (status now decided in `src/proxy.ts`) with a production HTTP smoke test. A local Lighthouse run (mobile emulation, production build, mock database): `/` 95 / 100 / 100 / 100 and `/analyze` 96 / 100 / 100 / 100 for performance / accessibility / best practices / SEO; a report page 100 / 100 / 100 / 63 (SEO lower because report pages are deliberately `noindex`). Not a deployed-site score. 264 tests passing at the end of the day. Phase 7 started late in the day.
**Learned:** With Cache Components, Next.js always sends the prerendered shell with status 200, so `notFound()` inside a page cannot produce a 404 and `instant = false` does not change that. A proxy that checks storage before streaming can.
**Stuck on:** Live Supabase, Resend and OpenAI accounts are not configured, so nothing has run against them. Anything in this repo about those integrations is tested with mocks only.
**Tomorrow:** Documentation, checklist, deployment, real interviews, commits.

## Day 4 — 2026-12-18

**Hours worked:** TODO (not recorded)
**Shipped today:** Phase 7 documentation, started in a session ending around 19:00 IST: `README.md`, `DEPLOYMENT.md`, `TESTS.md`, the `ARCHITECTURE.md` diagram and sections, `.github/workflows/ci.yml`, `GTM.md`, `UNIT_ECONOMICS.md`, `METRICS.md`, `LANDING_COPY.md`, `CUSTOMER_CONVERSATIONS.md` (template only), this log. Two accuracy fixes to landing copy: the FAQ and principles text said tier placement used public benchmarks, but only provider documentation backs the per-model tiers and the task rules are labelled judgment. Added the lever-order explanation to the results assumptions.
**Learned:** TODO (your own words)
**Stuck on:** TODO (known from the record: no customer conversations held yet; no commits yet beyond the scaffold; no live accounts configured)
**Tomorrow:** TODO

## Day 5 — 2026-12-19

**Hours worked:** TODO (not recorded; the day is still in progress)
**Shipped today:** Final audit session (from about 10:38 IST): `RETRO.md` draft, `SUBMISSION_CHECKLIST.md`, a test that keeps `LANDING_COPY.md` in sync with the landing page, and a full re-run of all checks. TODO: add anything else you did today (interviews, commits, deployment).
**Learned:** TODO
**Stuck on:** TODO
**Tomorrow:** TODO

## Day 6 — 2026-12-20

**Hours worked:** TODO (day has not happened; fill in that day)
**Shipped today:** TODO
**Learned:** TODO
**Stuck on:** TODO
**Tomorrow:** Submit before 2026-12-21 23:59 IST.

## Assumptions made without asking (assignment rule)

- Meterline's discount is a flat 20% off list price on qualifying realtime spend, reported separately from official provider pricing.
- Prices are checked 2026-12-16 and applied as of the viewer's date; DeepSeek uses peak (not off-peak) prices; OpenAI prompts above 272,000 tokens are unpriced.
- Per-model tiers follow provider documentation; the minimum tier per task and quality, the easy-request routing shares (for example chat "good enough": 40%) and cache hit-rate assumptions are judgment and labelled so.
- "GPT-4-class" in an intake description maps to the nearest current model by tier and is flagged as inferred.
- Intake treats an unclear period as per month (the lower reading) so savings are not overstated.
- LLM budget: $5 per UTC day globally, enforced by worst-case reservation; reports are public and unlisted by random id.
