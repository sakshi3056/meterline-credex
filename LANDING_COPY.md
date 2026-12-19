# LANDING_COPY.md

Copy as shipped on the landing page (`src/components/landing/`). A test checks the hero and FAQ text below match the code.

## Hero

**Headline (9 words):** Find out what your LLM bill should really cost.

**Subheadline (21 words):** Describe your workload in plain English. Get a defensible, line-by-line breakdown of cheaper models, caching, batching and routing savings in seconds.

## Primary CTA

**Analyze my workload** (secondary: "See how it works"). Reassurance line under the buttons: "Free, no login", "Email only after you see results", "Deterministic math, sourced prices".

## Social proof

> **MOCKED. Placeholder, not real data.** There are no customers or usage numbers yet. Replace this block with real figures after launch.
>
> "[N] workloads analysed · $[X] a month in savings identified · [N] providers checked"

True, verifiable proof points that may be used today:

- Prices come from official provider pricing pages for six providers, and every report shows the date they were checked (`PRICING_SOURCES.md`).
- The cost engine is deterministic code with automated tests; the AI is used only to read your description.

## FAQ

### Is my data stored?

Nothing is saved until you choose to save a report. A saved report keeps your workload lines (models, volumes, token counts) and the calculated savings so it can be shared. Your email is used only to send you the link and is never shown on the public page.

### How accurate is this?

Current costs use published per-token prices, so they are as accurate as the numbers you enter. Savings are estimates: each lever states its assumptions (for example the routing split), and model tiers follow each provider's own documentation, and the rules for which tier may replace which are labelled judgment. Always test a cheaper model on your own prompts before switching.

### Why does an AI model only handle the intake step?

Turning free text into structured fields is where a language model helps. Costs and recommendations need to be repeatable and auditable, so they come from deterministic code. You review and edit extracted values before anything is calculated.

### What if the AI intake is down or gets my description wrong?

Extracted values are validated against a schema, and inferred fields are marked so you can correct them. If the AI call fails, times out or returns invalid data, you land on the manual form with a clear message. The tool works with the AI turned off.

### Why is this free, and what does Meterline get?

Meterline sells committed-use API capacity at a discount and runs a routing gateway. Teams with large workloads may want help capturing more savings, so we offer a call when the numbers justify it. If your savings are small, we say so.
