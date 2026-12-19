# UNIT_ECONOMICS.md

Everything here is an **assumption to be tested**, not measured data. Meterline is fictional.

## What a converted customer is worth

- Contract size: a customer routes **$15,000/month** of LLM spend through Meterline's committed capacity ($180,000/year). This is the middle of the $3k–$50k target band and above the $1,000/month savings threshold at which the results page promotes Meterline.
- Margin: the tool shows customers a flat 20% off list. Assume Meterline buys at a deeper volume discount and keeps **8% of spend** as gross margin: **$1,200/month = $14,400/year gross profit**.
- Lifetime: 24 months (assumption; API spend is sticky but model prices fall). **LTV = $14,400 x 2 = $28,800 gross profit.**
- Acceptable CAC with LTV/CAC ≥ 3: **≤ $9,600**.

## Customer acquisition cost per channel

Channels are unpaid, so cost is founder time at an assumed **$75/hour**. Plan from GTM.md: 100 reports in 30 days, 60 hours, **$4,500**.

| Channel                       |  Hours |       Cost | Reports | Cost per report | CAC per paying customer at 1.5% report-to-paid |
| ----------------------------- | -----: | ---------: | ------: | --------------: | ---------------------------------------------: |
| Show HN launch                |     20 |     $1,500 |      35 |          $42.86 |                                         $2,857 |
| Communities (Reddit, Discord) |     15 |     $1,125 |      25 |          $45.00 |                                         $3,000 |
| Outreach and newsletters      |     15 |     $1,125 |      20 |          $56.25 |                                         $3,750 |
| Search and content            |     10 |       $750 |      20 |          $37.50 |                                         $2,500 |
| **Blended**                   | **60** | **$4,500** | **100** |      **$45.00** |                                     **$3,000** |

Blended LTV/CAC = $28,800 / $3,000 = **9.6**.

## Conversion rates needed

Funnel assumption: 10% of reports show savings above $1,000/month; 60% of those request a call; 25% of calls become paying.

100 reports -> 10 qualified -> 6 calls -> **1.5 paying** (1.5% report-to-paid).

Break-even for LTV/CAC = 3: cost per report $45 divided by the report-to-paid rate must be ≤ $9,600, so the rate must be **≥ 0.47%**. With 25% call-to-paid and a 60% call request rate, that is **≥ 1.9% of reports from qualified visitors requesting a call**, or about 3.1% reports above the $1,000 threshold. Below these, the channel mix or the product's qualification step must change.

## What must be true for $1M ARR in 18 months

I count ARR conservatively as **annualised gross profit**, not pass-through revenue. (Counting resold spend as revenue, six customers would be $1.08M, which flatters the business, so I do not use it.)

- $1,000,000 / $14,400 = 69.4, so **70 paying customers**, about 3.9 new customers a month.
- At 1.5% report-to-paid: 70 / 0.015 = **4,667 reports**, about 260 a month (9 a day).
- At a pessimistic 0.5%: 70 / 0.005 = **14,000 reports**, about 780 a month (26 a day).
- Retention: 24-month average lifetime holds, so early customers still count at month 18.
- Capacity supply: Meterline can actually buy at a discount deep enough to leave 8% margin after giving customers 20% off list. If margin is 4%, customers needed double to 140.

The riskiest assumptions are the 8% margin and the 10% share of reports above $1,000. Both should be validated first with real provider quotes and the first 100 reports.
