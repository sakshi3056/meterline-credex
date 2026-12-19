"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { analyzeWorkload, isoDateLocal } from "@/lib/results/analyze";
import { buildDashboard } from "@/lib/results/view-model";
import { validateDraftLines } from "@/lib/workload/draft";
import {
  getServerSnapshot,
  getSnapshot,
  subscribe,
} from "@/lib/workload/store";
import type { FormState } from "@/lib/workload/persistence";
import { AlertsCta } from "./alerts-cta";
import { AssumptionsPanel } from "./assumptions-panel";
import { HeadlineCards } from "./headline-cards";
import { SharePanel } from "./share-panel";
import { LeadForm } from "./lead-form";
import { LeverChart } from "./lever-chart";
import { LineBreakdown } from "./line-breakdown";
import { MeterlineCallout } from "./meterline-callout";

function Skeleton() {
  return (
    <div
      className="space-y-6"
      aria-busy="true"
      aria-label="Calculating your estimate"
    >
      <div className="h-40 animate-pulse rounded-2xl bg-ink-100/70 motion-reduce:animate-none" />
      <div className="h-72 animate-pulse rounded-2xl bg-ink-100/70 motion-reduce:animate-none" />
    </div>
  );
}

function BackToForm({ label = "Edit your workload" }: { label?: string }) {
  return (
    <ButtonLink href="/analyze" variant="secondary">
      {label}
    </ButtonLink>
  );
}

function Loaded({ state }: { state: FormState }) {
  // Lazy initializer runs client-side only (the server snapshot is null).
  const [asOf] = useState(() => isoDateLocal(new Date()));
  const validation = useMemo(() => validateDraftLines(state.lines), [state]);
  const outcome = useMemo(
    () => (validation.ok ? analyzeWorkload(validation.lines, asOf) : null),
    [validation, asOf],
  );
  const dashboard = useMemo(
    () =>
      outcome && outcome.ok
        ? buildDashboard(outcome.result, outcome.lines)
        : null,
    [outcome],
  );

  if (!validation.ok) {
    const empty = state.lines.length === 0;
    return (
      <div className="space-y-4">
        <Alert
          tone={empty ? "info" : "error"}
          title={
            empty
              ? "No workload yet"
              : `Fix ${validation.errorCount} ${validation.errorCount === 1 ? "field" : "fields"} to see your estimate`
          }
        >
          {empty
            ? "Add at least one workload line to get an estimate."
            : "Some workload lines are incomplete or invalid. Open the form to see each problem next to its field."}
        </Alert>
        <BackToForm label="Go to the workload form" />
      </div>
    );
  }
  if (!outcome || !outcome.ok || !dashboard) {
    return (
      <div className="space-y-4">
        <Alert tone="error" title="We couldn't calculate your estimate">
          {outcome && !outcome.ok ? outcome.message : "Please try again."}
        </Alert>
        <BackToForm />
      </div>
    );
  }

  const { mode, headline } = dashboard;
  return (
    <div className="space-y-8">
      <Alert tone="info" title="These are estimates, not quotes">
        Based on your numbers and the assumptions listed below, using official
        list prices as of {dashboard.asOf}. Your invoice will differ.
      </Alert>

      {mode === "unpriced" ? (
        <Alert
          tone="warning"
          title="We have no official price for these workloads"
        >
          We never guess prices. See the notes below, then adjust your lines.
        </Alert>
      ) : (
        <>
          <HeadlineCards headline={headline} />
          {mode === "meterline" && <MeterlineCallout headline={headline} />}
          {mode === "efficient" && (
            <AlertsCta
              monthlySavings={headline.monthlySavings}
              lines={outcome.lines}
              noChange={dashboard.lines.every((l) =>
                l.recommendation.startsWith("Keep "),
              )}
            />
          )}
          <LeverChart levers={dashboard.levers} headline={headline} />
          <LineBreakdown lines={dashboard.lines} />
          <SharePanel lines={outcome.lines} />
          {mode !== "efficient" && (
            <LeadForm
              intent="report"
              lines={outcome.lines}
              offerCall={mode === "meterline"}
              title="Email me this estimate"
              description="Get a summary of these results. We only ask for your email after you've seen them."
              submitLabel="Email my estimate"
              consentLabel="Email me this estimate."
            />
          )}
        </>
      )}

      {dashboard.unpriced.length > 0 && (
        <section aria-labelledby="unpriced-heading">
          <h2
            id="unpriced-heading"
            className="text-lg font-semibold text-ink-950"
          >
            Not priced
          </h2>
          <ul className="mt-3 space-y-2">
            {dashboard.unpriced.map((u) => (
              <li key={u.lineId}>
                <Alert tone="warning" title={u.label}>
                  {u.message} This line is excluded from every total above.
                </Alert>
              </li>
            ))}
          </ul>
        </section>
      )}

      <AssumptionsPanel items={dashboard.assumptions} />
      <div>
        <BackToForm />
      </div>
    </div>
  );
}

export function ResultsDashboard() {
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return (
    <Container className="py-12 sm:py-16">
      <header className="mb-10 max-w-3xl">
        <p className="text-sm font-medium text-brand-700">Step 2 of 2</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-balance text-ink-950 sm:text-4xl">
          Your estimated savings
        </h1>
      </header>
      {state ? <Loaded state={state} /> : <Skeleton />}
    </Container>
  );
}
