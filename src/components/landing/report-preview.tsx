import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

/**
 * Static, clearly labelled illustration of the report layout.
 * Figures here are NOT computed pricing; real reports come from the cost engine.
 */
const LEVERS = [
  { label: "Model downgrade", share: 62 },
  { label: "Batch pricing", share: 21 },
  { label: "Prompt caching", share: 12 },
  { label: "Routing", share: 5 },
] as const;

export function ReportPreview() {
  return (
    <figure className="relative">
      <Card className="overflow-hidden shadow-lg">
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <p className="text-sm font-medium text-ink-900">Savings report</p>
          <Badge>Illustrative example</Badge>
        </div>

        <dl className="grid grid-cols-3 divide-x divide-line border-b border-line">
          <PreviewStat label="Today" value="$18,400" unit="/mo" />
          <PreviewStat label="Optimised" value="$6,150" unit="/mo" />
          <PreviewStat label="Saved" value="$147k" unit="/yr" highlight />
        </dl>

        <div className="space-y-4 px-5 py-5">
          <p className="text-xs font-medium tracking-wide text-ink-500 uppercase">
            Where the savings come from
          </p>
          <ul className="space-y-3">
            {LEVERS.map((lever) => (
              <li key={lever.label}>
                <div className="mb-1.5 flex justify-between text-sm">
                  <span className="text-ink-700">{lever.label}</span>
                  <span className="tabular font-medium text-ink-900">
                    {lever.share}%
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-ink-100">
                  <div
                    className="h-full rounded-full bg-brand-600"
                    style={{ width: `${lever.share}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="border-t border-line bg-paper px-5 py-4">
          <p className="text-sm text-ink-600">
            <span className="font-medium text-ink-900">Support bot:</span> move
            easy tickets to a small model and keep the frontier model for hard
            ones.
          </p>
        </div>
      </Card>
      <figcaption className="mt-3 text-center text-xs text-ink-500">
        Sample layout with placeholder figures. Your report uses real, sourced
        prices.
      </figcaption>
    </figure>
  );
}

interface PreviewStatProps {
  label: string;
  value: string;
  unit: string;
  highlight?: boolean;
}

function PreviewStat({ label, value, unit, highlight }: PreviewStatProps) {
  return (
    <div className="px-3 py-4 sm:px-5">
      <dt className="text-xs text-ink-500">{label}</dt>
      <dd
        className={`tabular mt-1 text-lg font-semibold tracking-tight sm:text-2xl ${
          highlight ? "text-brand-700" : "text-ink-950"
        }`}
      >
        {value}
        <span className="ml-0.5 text-xs font-normal text-ink-500">{unit}</span>
      </dd>
    </div>
  );
}
