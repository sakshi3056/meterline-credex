# Security, limits and failure behavior (Phase 5)

## Secrets

`OPENAI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY` are read only in server code (`src/lib/server`, `src/app/api`). A boundary test fails if client code imports server modules or reads `process.env`. The service-role key bypasses Row Level Security, so it must never get a `NEXT_PUBLIC_` prefix. Tables have RLS enabled with no policies and `anon`/`authenticated` privileges revoked, so a leaked anon key reads nothing.

## Storage (`supabase/migrations/0001_phase5.sql`)

- `leads`: email (lower-cased), optional company, role, spend band, intent (`report` | `price_alert`), wants_call, the validated workload lines, the server-computed monthly savings, unsubscribe token. Unique on (email, intent): re-submitting updates the row and counts as fresh consent (clears an unsubscribe).
- `usage_counters` + `consume_quota()`: one atomic SQL function backs every rate limit and the spend cap, so limits are global across serverless instances. IPs and emails are SHA-256 hashed (optional `RATE_LIMIT_SALT`) before they become counter keys.
- The server re-validates every line with the shared Zod schema and recomputes savings with the engine. Client-sent figures are never stored or emailed.

## Limits

| Surface                | Limit                                                                                               | When exceeded                                  |
| ---------------------- | --------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| `/api/leads` body      | 48 KB, max 10 lines, email 254, company 100 chars, enums for role/band, control characters rejected | 413 / 400 with per-field errors                |
| `/api/leads` per IP    | 5 per hour                                                                                          | 429 + `Retry-After`                            |
| `/api/leads` per email | 3 per day (stops mail-bombing an address)                                                           | 429                                            |
| Honeypot field         | must be empty                                                                                       | 400, nothing stored                            |
| `/api/intake` input    | 2,000 chars, 8 KB body                                                                              | 400 / 413                                      |
| `/api/intake` per IP   | 10 per hour                                                                                         | 429 + `Retry-After`                            |
| `/api/intake` calls    | `INTAKE_DAILY_CALL_CAP` per instance per UTC day (default 1,000)                                    | 503 `daily_cap`                                |
| **LLM spend**          | **$5 per UTC day, global**                                                                          | 503 `daily_cap`; the form still works manually |

## Hard $5/day cap

Before each LLM call the server reserves its worst-case cost against a global daily budget: every input byte counted as a token (a token is never shorter than a byte), plus the full `max_completion_tokens`, priced from the official rates in `src/lib/pricing` (the highest listed rates if the model is unpriced). If the reservation does not fit, no call is made. Real spend is at most the reserved amount, so a visitor cannot exceed the budget. `LLM_DAILY_BUDGET_USD` can lower the budget but is clamped to 5. Per-call cost with the default model is about a quarter of a cent. Also set a monthly budget limit on the OpenAI project as a second, provider-side backstop.

## Failure behavior

- **No Supabase configured:** `/api/leads` returns 503 `not_configured`; nothing is stored, the UI says so. In production AI intake is disabled (cannot enforce the cap); in development an in-memory store is used.
- **Quota backend error:** fail closed (503 `unavailable`), no LLM call, no lead write.
- **Lead write fails:** 503, no email sent, UI says nothing was saved.
- **Email fails or not configured after a successful save:** 200 with `emailSent: false`; the UI says the details are saved but no email was sent. It never claims an email went out unless Resend accepted it.
- **Network or malformed response in the browser:** shown as "not saved".
- **Unsubscribe:** every email has a link; GET shows a confirm button only (scanners that prefetch links cannot unsubscribe anyone), POST records it. Tokens are UUID-validated before touching a query.

## Verification status

The SQL migration was executed against an embedded Postgres (PGlite): the atomic quota function allows exactly up to the limit and refuses over-limit amounts, upserts keep the unsubscribe token, uppercase emails are rejected, and `anon`/`authenticated` hold no grants. HTTP paths to Supabase, Resend and OpenAI are tested with mocked `fetch`; they have not been exercised against live accounts.

Both POST endpoints require `Content-Type: application/json`, which forces a CORS preflight for cross-site pages, so other sites cannot submit forms or burn the spend budget from visitors' browsers.

## Shareable reports (Phase 6)

- **URL:** `/r/<id>`, where the id is 16 random bytes (128 bits) from `crypto.randomBytes`, base64url, 22 characters. Ids are not derived from content, so identical inputs get different ids and nothing can be enumerated or guessed. The route and the database both enforce the exact pattern; malformed ids get a real 404 from `src/proxy.ts` before any query, and only well-formed ids are the only value ever placed in a query.
- **What is stored:** `reports(id, snapshot, as_of, created_at)`. The snapshot is the display view-model computed on the server from the validated workload: models, volumes, costs, levers, recommendations, assumptions. It never contains email, company, role, spend band, the client's line ids, or the user's free-text line labels (labels can name a company, so every line is relabelled "Workload N" before the engine runs). The report row has no foreign key to a lead; only the private `leads.report_id` points one way, from the lead to its report.
- **Access:** the table has RLS on and no anon/authenticated grants. Pages read it server-side with the service-role key; the browser only ever receives rendered HTML. Anyone with the link can view the report, which is by design (unlisted, not private). Reports have no expiry and there is no delete-my-report flow yet.
- **Indexing:** report pages are `noindex, nofollow` with `Referrer-Policy`-style `no-referrer`. `robots.txt` does not block `/r/` because link-preview crawlers (X, Facebook, Slack) obey it and would then show no card.
- **Creating:** `POST /api/reports` needs JSON, caps the body at 48 KB, validates lines with the shared schema, allows 10 new reports per IP per hour, refuses to publish a workload that could not be priced, and answers 503 without a URL if storage fails.
- **Failure behavior:** `src/proxy.ts` decides the HTTP status before any streaming: malformed id or no such report → real 404 (noindex); storage outage → 503 with `Retry-After`, never a false 404; found → the page. The page keeps its own not-found / outage UI as a fallback for races. Link-preview images for missing reports are 404 too, and never include private data. The extra storage read per request is the price of a correct status.
- **Emails** include the report link when one was created; if report creation fails the lead is still saved and the email falls back to the same-browser results link.

## Known limitations

- Reports are immutable snapshots: prices shown are those used on the day the link was created.
- Anyone who receives a link can forward it; there is no revoke.

- No double opt-in: anyone can enter an address, so one email goes to it (max 3 per address per day, 5 sign-ups per IP per hour) with an unsubscribe link.

- IP comes from `x-forwarded-for`; this is trustworthy behind Vercel (which sets it) but spoofable on a bare server.
- No CAPTCHA. The honeypot stops naive bots; per-IP and per-email quotas bound the rest.
- The email's "report link" reopens results from the same browser's saved form; shareable report URLs are not built yet.
- Price-change alerts are stored, and the confirmation says monitoring is not automated. No job re-runs saved reports yet.
- `unsubscribed_at` is recorded; there is no admin tool to export or purge leads.
- The reservation is conservative, so the real number of calls per day is lower than $5 would buy.
