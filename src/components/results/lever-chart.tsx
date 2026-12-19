import { Card } from "@/components/ui/card";
import type { Headline, LeverBar } from "@/lib/results/view-model";

export function LeverChart({
  levers,
  headline,
}: {
  levers: LeverBar[];
  headline: Headline;
}) {
  return (
    <Card className="p-5 sm:p-6" role="region" aria-labelledby="levers-heading">
      <h2 id="levers-heading" className="text-lg font-semibold text-ink-950">
        Where the savings come from
      </h2>
      <p className="mt-1 text-sm text-ink-600">
        Each lever is applied in order and measured on what the previous one
        left, so the bars add up to your total monthly savings of{" "}
        {headline.monthlySavings}.
      </p>
      <ul className="mt-5 space-y-4">
        {levers.map((lever) => (
          <li key={lever.id}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 text-sm">
              <span className="font-medium text-ink-900">{lever.label}</span>
              <span className="tabular text-ink-900">{lever.saving}</span>
            </div>
            <div
              className="mt-1.5 h-3 overflow-hidden rounded-full bg-ink-100"
              role="img"
              aria-label={`${lever.label}: ${lever.saving} per month`}
            >
              <div
                className={`h-full rounded-full ${lever.assumed ? "bg-amber-700/70" : "bg-brand-600"}`}
                style={{ width: `${lever.widthBp / 100}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-5 flex flex-wrap gap-x-6 gap-y-1 text-xs text-ink-600">
        <span>
          <span
            aria-hidden
            className="mr-1.5 inline-block size-2.5 rounded-full bg-brand-600"
          />
          Official provider pricing: {headline.providerPricedSavings}
        </span>
        <span>
          <span
            aria-hidden
            className="mr-1.5 inline-block size-2.5 rounded-full bg-amber-700/70"
          />
          Assumed Meterline offer: {headline.meterlineAssumedSavings}
        </span>
      </p>
    </Card>
  );
}
