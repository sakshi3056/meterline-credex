import { Card } from "@/components/ui/card";
import type { Headline } from "@/lib/results/view-model";

export function MeterlineCallout({ headline }: { headline: Headline }) {
  return (
    <Card
      className="border-brand-200 bg-brand-50 p-6 sm:p-8"
      role="region"
      aria-labelledby="meterline-heading"
    >
      <h2
        id="meterline-heading"
        className="text-xl font-semibold text-brand-800"
      >
        At this spend, committed capacity is worth a conversation
      </h2>
      <p className="mt-2 max-w-3xl text-ink-800">
        Your estimated savings top $1,000 a month. Meterline offers committed
        capacity at an assumed 20% off qualifying spend, worth about{" "}
        <strong>{headline.meterlineAssumedSavings}</strong> a month on this
        workload. That discount is a Meterline offer, not an official provider
        price, and is not included in the{" "}
        <strong>{headline.providerPricedSavings}</strong> of provider-priced
        savings (<span className="tabular">{headline.providerPricedPct}</span>
        ). Terms are confirmed in a quote.
      </p>
      <p className="mt-3 text-sm text-ink-600">
        Only realtime spend on current, officially priced models qualifies.
        Batch traffic, preview and unverified models do not.
      </p>
    </Card>
  );
}
