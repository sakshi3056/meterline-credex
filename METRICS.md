# METRICS.md

Targets below are hypotheses to test, not measurements. Meterline is fictional and has no traffic yet.

## North Star metric

**Qualified reports per month**: completed reports with estimated savings above $1,000/month where the visitor has left an email. People use a cost tool a few times a year, so users per day is the wrong measure. A qualified report is the event that leads to a Meterline conversation: it proves a real workload, a real saving large enough for committed capacity to matter, and permission to follow up.

## Three input metrics

1. **Visit-to-completed-report rate** (target 15%). It shows whether the input flow, including AI intake, is easy enough. Watch the intake-to-manual-fallback share beside it (target below 30%).
2. **Share of completed reports above $1,000/month** (target 10%). It shows whether the right people arrive. It falls when traffic is hobbyists and rises with engineering-lead channels.
3. **Report-to-email rate** (target 20%), plus public-link shares per report (target 10%). It shows whether the results are persuasive enough to be saved and passed on, which is the organic loop.

## What to instrument first

The database already records leads (intent, spend band, estimated savings, call opt-in, timestamps) and reports (creation time). First add privacy-light, cookie-free event counts for: landing view, form started, intake used, intake fell back, results viewed (with savings band only), share created, lead saved, public report viewed. Record the traffic source (referrer) per report so channels can be compared. Do not record workload contents or emails in analytics events.

## What number would make me change direction

- If after the first 1,000 visitors **fewer than 3% of completed reports** show savings above $1,000/month, the audience is wrong. Move effort from broad communities to engineering-lead outreach and larger-company channels, or lower the product's promise.
- If the **intake fallback rate exceeds 30%**, fix the intake prompt before spending on traffic.
- If **report-to-email stays under 5%** while completion is healthy, the results page or email ask is failing, so redesign it before further acquisition work.
- If calls booked per 100 qualified reports stay below 20 after 50 qualified reports, the Meterline offer, not the tool, is the problem.
