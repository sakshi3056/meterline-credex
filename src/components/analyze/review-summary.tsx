import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getModel } from "@/lib/catalog/models";
import { QUALITY_OPTIONS, TASK_TYPE_LABELS } from "@/lib/catalog/options";
import type { WorkloadLine } from "@/lib/schemas/workload";
import type { DraftValidation } from "@/lib/workload/draft";

const number = new Intl.NumberFormat("en-US");

function qualityLabel(value: WorkloadLine["quality"]): string {
  return (
    QUALITY_OPTIONS.find((option) => option.value === value)?.label ?? value
  );
}

export function ReviewSummary({ validation }: { validation: DraftValidation }) {
  if (!validation.ok) {
    return (
      <Alert
        tone="error"
        title={`Fix ${validation.errorCount} ${validation.errorCount === 1 ? "field" : "fields"} before continuing`}
      >
        Each problem is shown next to its field.
      </Alert>
    );
  }

  return (
    <Card className="p-5 sm:p-6" aria-labelledby="review-heading" role="region">
      <h2 id="review-heading" className="text-lg font-semibold text-ink-950">
        Workload confirmed
      </h2>
      <p className="mt-1 text-sm text-ink-600">
        {validation.lines.length}{" "}
        {validation.lines.length === 1 ? "line passes" : "lines pass"}{" "}
        validation and {validation.lines.length === 1 ? "is" : "are"} saved in
        this browser.
      </p>
      <ul className="mt-4 divide-y divide-line rounded-xl border border-line">
        {validation.lines.map((line, index) => (
          <li key={line.id} className="px-4 py-3 text-sm">
            <p className="font-medium text-ink-950">
              {line.label || `Line ${index + 1}`}
              <span className="font-normal text-ink-600">
                {" "}
                · {getModel(line.modelId)?.name ?? line.modelId}
              </span>
            </p>
            <p className="tabular mt-0.5 text-ink-600">
              {number.format(line.requestsPerMonth)} requests/mo ·{" "}
              {number.format(line.avgInputTokens)} in /{" "}
              {number.format(line.avgOutputTokens)} out tokens ·{" "}
              {TASK_TYPE_LABELS[line.taskType]} · {qualityLabel(line.quality)} ·{" "}
              {line.repeatedPrefixPct}% repeated prefix · {line.batchablePct}%
              batchable
            </p>
          </li>
        ))}
      </ul>
      <div className="mt-5">
        <ButtonLink href="/analyze/results" size="lg">
          See my estimated savings
        </ButtonLink>
      </div>
    </Card>
  );
}
