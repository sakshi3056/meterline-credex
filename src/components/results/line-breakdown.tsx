import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  modelParts,
  visibleAlternatives,
  visibleLevers,
  visibleStrings,
  type VisibleAlternative,
} from "@/lib/results/visible";
import type { LineView } from "@/lib/results/view-model";

export const NO_ALTERNATIVES_MESSAGE =
  "No additional alternatives available for this workload.";

function Alternatives({
  alternatives,
}: {
  alternatives: VisibleAlternative[];
}) {
  if (alternatives.length === 0) {
    return <p className="text-sm text-ink-600">{NO_ALTERNATIVES_MESSAGE}</p>;
  }
  return (
    <div>
      <h4 className="text-sm font-semibold text-ink-950">
        {alternatives.length === 1
          ? "Top option"
          : `Top ${alternatives.length} options`}
      </h4>
      <ol className="mt-2 space-y-3">
        {alternatives.map((alt) => (
          <li
            key={alt.rank}
            className="rounded-xl border border-line p-4 text-sm"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium text-ink-950">
                {alt.rank}. {alt.title}
              </span>
              {alt.isRecommended && <Badge tone="brand">Recommended</Badge>}
            </div>
            <ul className="mt-2 space-y-1 text-ink-700">
              {alt.models.map((m) => (
                <li key={m.name} className="tabular">
                  {modelParts(m).map((part, i) => (
                    <span key={i}>
                      {i > 0 && (
                        <span aria-hidden="true" className="px-1.5">
                          ·
                        </span>
                      )}
                      {part}
                    </span>
                  ))}
                </li>
              ))}
            </ul>
            <p className="tabular mt-2 text-ink-900">
              {alt.finalCost}/mo{alt.saving ? ` · saves ${alt.saving}` : ""}
            </p>
            {alt.tradeoffs.length > 0 && (
              <ul className="mt-2 list-disc pl-5 text-ink-600">
                {alt.tradeoffs.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ol>
      <p className="mt-2 text-xs text-ink-500">
        Per-token prices are official list prices before caching, batch or
        Meterline discounts.
      </p>
    </div>
  );
}

function Detail({ line }: { line: LineView }) {
  const alternatives = visibleAlternatives(line.alternatives);
  const levers = visibleLevers(line.levers);
  if (alternatives.length === 0 && levers.length === 0) return null;
  return (
    <details className="mt-4">
      <summary className="cursor-pointer text-sm font-medium text-brand-700">
        Alternatives and lever detail
      </summary>
      <div className="mt-3 space-y-5">
        <Alternatives alternatives={alternatives} />
        {levers.length > 0 && (
          <div>
            <h4 className="text-sm font-semibold text-ink-950">
              Levers for this workload
            </h4>
            <ul className="mt-2 space-y-1 text-sm text-ink-700">
              {levers.map((l) => (
                <li key={l.label}>
                  <span className="font-medium">{l.label}</span>:{" "}
                  {l.applied ? l.saving || "applied" : "skipped"}
                  {l.reason ? ` — ${l.reason}` : ""}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </details>
  );
}

export function LineBreakdown({ lines }: { lines: LineView[] }) {
  return (
    <section aria-labelledby="lines-heading">
      <h2 id="lines-heading" className="text-lg font-semibold text-ink-950">
        Per-workload breakdown
      </h2>
      <ul className="mt-3 space-y-4">
        {lines.map((line) => (
          <li key={line.lineId}>
            <Card className="p-5 sm:p-6">
              <h3 className="text-base font-semibold text-ink-950">
                {line.label}
              </h3>
              <p className="mt-0.5 text-sm text-ink-600">
                {line.currentModel} · {line.taskType}
              </p>
              <dl className="tabular mt-4 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-3 lg:grid-cols-6">
                {[
                  ["Requests/mo", line.requests],
                  ["Input tokens/mo", line.inputTokens],
                  ["Output tokens/mo", line.outputTokens],
                  ["Current cost", line.baseline],
                  ["Optimized cost", line.final],
                  ["Savings", `${line.savings} (${line.savingsPct})`],
                ].map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-ink-500">{k}</dt>
                    <dd className="font-medium text-ink-950">{v}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-4 text-sm font-medium text-ink-950">
                Recommendation: {line.recommendation}
              </p>
              {visibleStrings(line.explanation).length > 0 && (
                <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-ink-700">
                  {visibleStrings(line.explanation).map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              )}
              <Detail line={line} />
            </Card>
          </li>
        ))}
      </ul>
    </section>
  );
}
