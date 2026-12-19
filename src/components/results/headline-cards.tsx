import { Card } from "@/components/ui/card";
import type { Headline } from "@/lib/results/view-model";

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "brand";
}) {
  return (
    <Card className="p-5">
      <dt className="text-sm text-ink-600">{label}</dt>
      <dd
        className={`tabular mt-1 text-2xl font-semibold ${tone === "brand" ? "text-brand-700" : "text-ink-950"}`}
      >
        {value}
      </dd>
    </Card>
  );
}

export function HeadlineCards({ headline }: { headline: Headline }) {
  return (
    <section aria-labelledby="headline-heading">
      <h2 id="headline-heading" className="sr-only">
        Summary
      </h2>
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Stat label="Current monthly spend" value={headline.monthlyBaseline} />
        <Stat
          label="Optimized monthly spend"
          value={headline.monthlyOptimized}
        />
        <Stat
          label="Monthly savings (est.)"
          value={headline.monthlySavings}
          tone="brand"
        />
        <Stat
          label="Annual savings (est.)"
          value={headline.annualSavings}
          tone="brand"
        />
        <Stat label="Savings" value={headline.savingsPct} tone="brand" />
      </dl>
      <p className="mt-3 text-sm text-ink-600">
        Of the monthly savings,{" "}
        <strong>{headline.providerPricedSavings}</strong> comes from official
        provider pricing and <strong>{headline.meterlineAssumedSavings}</strong>{" "}
        from the assumed Meterline committed-capacity discount.
      </p>
    </section>
  );
}
