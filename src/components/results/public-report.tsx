import { ButtonLink } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import type { ReportSnapshot } from "@/lib/schemas/report";
import { AssumptionsPanel } from "./assumptions-panel";
import { HeadlineCards } from "./headline-cards";
import { LeverChart } from "./lever-chart";
import { LineBreakdown } from "./line-breakdown";

/** Read-only view of a stored snapshot. Renders only fields that are public by construction. */
export function PublicReport({ snapshot }: { snapshot: ReportSnapshot }) {
  const { dashboard } = snapshot;
  return (
    <div className="space-y-8">
      <Alert tone="info" title="A shared estimate, not a quote">
        Someone ran their LLM workload through Meterline. Figures use official
        list prices as of {dashboard.asOf} and the assumptions below. Names and
        contact details are never part of a shared report.
      </Alert>
      <HeadlineCards headline={dashboard.headline} />
      <LeverChart levers={dashboard.levers} headline={dashboard.headline} />
      <LineBreakdown lines={dashboard.lines} />
      {dashboard.unpriced.length > 0 && (
        <Alert tone="warning" title="Some workloads were not priced">
          {dashboard.unpriced.length} workload
          {dashboard.unpriced.length === 1 ? "" : "s"} had no official price and{" "}
          {dashboard.unpriced.length === 1 ? "is" : "are"} excluded from every
          total.
        </Alert>
      )}
      <AssumptionsPanel items={dashboard.assumptions} />
      <section
        aria-labelledby="own-heading"
        className="rounded-2xl border border-brand-200 bg-brand-50 p-6 sm:p-8"
      >
        <h2 id="own-heading" className="text-xl font-semibold text-brand-800">
          What would you save?
        </h2>
        <p className="mt-2 max-w-2xl text-ink-800">
          Describe your own workload and get an estimate like this in a minute.
          No sign-up required.
        </p>
        <ButtonLink href="/analyze" size="lg" className="mt-5">
          Estimate my savings
        </ButtonLink>
      </section>
    </div>
  );
}
