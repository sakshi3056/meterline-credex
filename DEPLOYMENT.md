# DEPLOYMENT.md — beginner-friendly deployment guide

Nothing here has been run against live accounts yet. Follow it in order and tick each check. If a step fails, see "Troubleshooting" at the bottom.

## 0. What you need

| Service                               | Why                                                  | Cost          |
| ------------------------------------- | ---------------------------------------------------- | ------------- |
| GitHub                                | public repo (required by the assignment) and CI      | free          |
| Vercel (or Netlify/Cloudflare/Render) | live URL                                             | free tier     |
| Supabase                              | stores leads, public reports and rate-limit counters | free tier     |
| Resend                                | sends the confirmation email                         | free tier     |
| OpenAI                                | AI intake (optional; the app works without it)       | pay as you go |

## 1. Put the code on GitHub

1. Create an empty **public** repository on github.com (no README).
2. In PowerShell inside the project folder follow the commands in `SUBMISSION_CHECKLIST.md` ("Git" section). Never commit `.env.local` (it is git-ignored).
3. Open the repo's **Actions** tab after pushing; the `CI` workflow must turn green.

## 2. Supabase

1. supabase.com → **New project**. Save the database password somewhere safe.
2. Left menu → **SQL Editor** → **New query**. Open `supabase/migrations/0001_phase5.sql` in your editor, copy everything, paste, **Run**. You should see "Success".
3. New query again. Copy `supabase/migrations/0002_reports.sql`, paste, **Run**. **Order matters: 0001, then 0002.**
4. **Project Settings → API**: copy the **Project URL** (`SUPABASE_URL`) and the **service_role** key (`SUPABASE_SERVICE_ROLE_KEY`).
   The service_role key is a master key. Only put it in Vercel's environment variables. Never in code, chat or screenshots.
5. **Table Editor** should list `leads`, `reports`, `usage_counters`.

## 3. Resend

1. resend.com → create an API key (`RESEND_API_KEY`).
2. Best: **Domains → Add domain**, add the DNS records they show at your domain registrar, wait until verified, then use `EMAIL_FROM="Meterline <hello@your-domain>"`.
3. No domain yet? Resend documents a test sender (`onboarding@resend.dev`) that can only email your own account address. Check Resend's current docs. That is enough to test, but real visitors will not receive email until a domain is verified.

## 4. OpenAI (optional)

1. platform.openai.com → create a **dedicated project** and an API key (`OPENAI_API_KEY`).
2. In the project's **Limits**, set a small monthly budget (for example $10). This is a second safety net behind the app's built-in $5/day cap.
3. Leave `OPENAI_INTAKE_MODEL` unset unless you know the model you want. The default is in `.env.example`.

## 5. Vercel

1. vercel.com → **Add New → Project** → import your GitHub repo. Framework should auto-detect as **Next.js**. Do not change build settings.
2. Before the first deploy open **Environment Variables** and add (Production and Preview):
   `NEXT_PUBLIC_SITE_URL` (temporarily `https://example.com`), `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `EMAIL_FROM`, `OPENAI_API_KEY`. Optional: `LLM_DAILY_BUDGET_USD`, `RATE_LIMIT_SALT` (any long random string).
3. **Deploy**. Vercel gives you a URL like `https://your-project.vercel.app`.
4. Set `NEXT_PUBLIC_SITE_URL` to that exact URL (no trailing slash), then **Deployments → ⋯ → Redeploy**. This variable is baked in at build time, so the redeploy is required. A custom domain: Project → **Settings → Domains**, add it, then update `NEXT_PUBLIC_SITE_URL` to the custom domain and redeploy.
5. Put the final URL in `README.md`.

## 6. Test it on the live site

Use your phone or a private window for the last check.

1. **Manual form + results:** open `/analyze`, fill a line (e.g. GPT-6.3 Astra, 400,000 requests, 1,500 in / 400 out, chat, "good enough"), see the results page. Reload `/analyze`: the form must still be filled.
2. **AI intake:** paste "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets." Fields appear with "Inferred" badges. Note any wrong value for RETRO.md question 3. To test the fallback, temporarily remove `OPENAI_API_KEY` in Vercel and redeploy: you should get a clear message and the manual form.
3. **Lead capture + email:** on a results page use "Email me this estimate" with your own address and the consent box. Expect a success message that says whether the email was sent. Check your inbox (and spam), then Supabase **Table Editor → leads** (one row) and **reports** (one row). Resend dashboard → **Emails** shows delivery.
4. **Unsubscribe:** open the link in the email, press Confirm. `unsubscribed_at` is now set in `leads`.
5. **Price-drop alert:** use a workload with tiny savings (e.g. 100 requests on GPT-6 Luna). You get the "already running efficiently" card and the alert form; submit it and check `leads` has intent `price_alert`.
6. **Public report:** click "Create public link", copy it, open it in another browser or on your phone without logging in. It shows models, volumes and savings and no email, company or workload names. A made-up link such as `/r/AAAAAAAAAAAAAAAAAAAAAA` must be a 404 page.
7. **Spend cap:** Supabase **Table Editor → usage_counters** has a row with key `llm_spend_micro` growing with each intake call (micro-dollars; 5,000,000 = $5).

## 7. Check link previews (Open Graph / Twitter)

1. Page source check in PowerShell: `curl.exe -s https://YOUR-URL/r/REPORT-ID | Select-String "og:image|twitter:card|og:title"`.
2. Open the `og:image` URL in a browser: a 1200x630 image with the savings figure.
3. Paste the report link into the LinkedIn Post Inspector or Facebook Sharing Debugger. X has no standalone validator now: paste the link into a draft post (do not publish) and look at the card. Slack and Discord also unfurl links.
4. If the preview shows `localhost`, `NEXT_PUBLIC_SITE_URL` is wrong. Fix it and redeploy.

## 8. Lighthouse (do this on the deployed URL)

```powershell
npx lighthouse https://YOUR-URL/ --preset=desktop --view
npx lighthouse https://YOUR-URL/ --only-categories=performance,accessibility,best-practices,seo --view
npx lighthouse https://YOUR-URL/analyze --view
```

The second command is the mobile default. Record real scores only. Report pages are `noindex` on purpose, so their SEO score is lower.

## 9. Logs and troubleshooting

- **Vercel:** project → **Logs** (runtime errors per request) and **Deployments → build logs**.
- **Supabase:** **Logs → API** shows database requests and error codes. **Resend:** **Emails** shows delivery status.

| Symptom                                                  | Likely cause and fix                                                                                                            |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| "Saving reports is not available" (503 `not_configured`) | `SUPABASE_URL` or key missing/blank in Vercel. Add, redeploy.                                                                   |
| "We couldn't save that just now" (503 `unavailable`)     | Migrations not run, wrong key, or Supabase paused. Run 0001 then 0002; check API logs.                                          |
| Foreign-key error on leads                               | 0002 not run (adds `leads.report_id`). Run it.                                                                                  |
| "Saved, but we couldn't send the confirmation email"     | `RESEND_API_KEY`/`EMAIL_FROM` wrong, domain unverified, or test sender used for a non-owner address. See Resend → Emails.       |
| Email links point to localhost                           | `NEXT_PUBLIC_SITE_URL` not set before the build; set and redeploy.                                                              |
| AI intake says unavailable                               | In production intake needs Supabase (spend cap). Set the Supabase variables.                                                    |
| AI intake says not configured                            | `OPENAI_API_KEY` missing. The manual form still works.                                                                          |
| AI intake times out                                      | Model slow, or your Vercel plan's function time limit is below the 20-second request timeout. Check Logs and the plan's limits. |
| AI intake rejected settings                              | If OpenAI rejects `reasoning_effort`, set `OPENAI_INTAKE_REASONING_EFFORT=omit` or a supported value.                           |
| 429 "Too many…"                                          | Rate limit (intake 10/hour/IP, leads 5/hour/IP, 3/day/email, reports 10/hour/IP). Wait.                                         |
| Share card has no image                                  | Page source `og:image` URL unreachable; check the URL and that `NEXT_PUBLIC_SITE_URL` is correct.                               |
| Report page 503                                          | Supabase unreachable. It recovers when storage does.                                                                            |
