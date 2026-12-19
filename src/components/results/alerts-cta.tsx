import type { WorkloadLine } from "@/lib/schemas/workload";
import { LeadForm } from "./lead-form";
import { Card } from "@/components/ui/card";

export function AlertsCta({
  monthlySavings,
  noChange,
  lines,
}: {
  monthlySavings: string;
  noChange: boolean;
  lines: readonly WorkloadLine[];
}) {
  return (
    <Card className="p-6" role="region" aria-labelledby="alerts-heading">
      <h2 id="alerts-heading" className="text-lg font-semibold text-ink-950">
        {noChange
          ? "You are already running efficiently"
          : "Little left to save right now"}
      </h2>
      <p className="mt-2 max-w-3xl text-ink-700">
        {noChange
          ? "We found no cheaper option that meets your quality requirements, and the price levers don't apply enough to matter."
          : `We estimate only ${monthlySavings} a month in savings. That's too small to justify a migration.`}{" "}
        We won&apos;t invent savings. Prices change, so the picture may too.
      </p>
      <div className="mt-4">
        <LeadForm
          intent="price_alert"
          lines={lines}
          title="Tell me when prices change for my stack"
          description="We'll email you if provider prices change for the models in this estimate."
          submitLabel="Notify me"
          consentLabel="Email me when prices change for these models."
        />
      </div>
    </Card>
  );
}
