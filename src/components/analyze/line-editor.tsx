"use client";

import { useId } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, MarkBadge, Select } from "@/components/ui/field";
import { TrashIcon } from "@/components/ui/icons";
import {
  MODEL_TIER_IDS,
  modelsForProvider,
  PROVIDER_IDS,
  PROVIDER_LABELS,
} from "@/lib/catalog/models";
import {
  QUALITY_OPTIONS,
  TASK_TYPE_IDS,
  TASK_TYPE_LABELS,
  TIER_LABELS,
} from "@/lib/catalog/options";
import { LIMITS } from "@/lib/schemas/workload";
import type { DraftLine, FieldKey, LineErrors } from "@/lib/workload/draft";
import { cn } from "@/lib/cn";

interface LineEditorProps {
  index: number;
  line: DraftLine;
  errors: LineErrors | undefined;
  canRemove: boolean;
  onFieldChange: (key: FieldKey | "label", value: string) => void;
  onRemove: () => void;
}

export function LineEditor({
  index,
  line,
  errors,
  canRemove,
  onFieldChange,
  onRemove,
}: LineEditorProps) {
  const base = useId();
  const number = index + 1;

  /** Props shared by every control: id, a11y wiring, error and AI-mark state. */
  function control(key: FieldKey, hasHint = false) {
    const id = `${base}-${key}`;
    const error = errors?.[key];
    const mark = line.marks[key];
    const describedBy =
      [hasHint ? `${id}-hint` : null, error ? `${id}-error` : null]
        .filter(Boolean)
        .join(" ") || undefined;
    return {
      id,
      error,
      mark,
      invalid: Boolean(error),
      "aria-describedby": describedBy,
    };
  }

  const provider = control("provider");
  const modelId = control("modelId");
  const requests = control("requestsPerMonth");
  const input = control("avgInputTokens");
  const output = control("avgOutputTokens");
  const task = control("taskType");
  const quality = control("quality");
  const prefix = control("repeatedPrefixPct", true);
  const batch = control("batchablePct", true);
  const labelId = `${base}-label`;

  const models = line.provider === "" ? [] : modelsForProvider(line.provider);
  const qualityMark = line.marks.quality;

  const numeric = (
    key: FieldKey,
    c: ReturnType<typeof control>,
    value: string,
  ) => ({
    id: c.id,
    value,
    inputMode: "decimal" as const,
    autoComplete: "off",
    invalid: c.invalid,
    mark: c.mark,
    "aria-describedby": c["aria-describedby"],
    onChange: (event: { target: { value: string } }) =>
      onFieldChange(key, event.target.value),
  });

  return (
    <Card className="p-5 sm:p-6">
      <fieldset>
        <legend className="sr-only">Workload line {number}</legend>

        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <p
              className="text-sm font-semibold text-ink-950"
              aria-hidden="true"
            >
              Line {number}
            </p>
            <div className="mt-2 max-w-md">
              <Field id={labelId} label="Name (optional)" error={errors?.label}>
                <Input
                  id={labelId}
                  value={line.label}
                  maxLength={LIMITS.maxLabelLength}
                  placeholder="e.g. Support chat assistant"
                  invalid={Boolean(errors?.label)}
                  onChange={(event) =>
                    onFieldChange("label", event.target.value)
                  }
                />
              </Field>
            </div>
          </div>
          <Button
            variant="ghost"
            onClick={onRemove}
            disabled={!canRemove}
            aria-label={`Remove line ${number}`}
            title={
              canRemove ? "Remove this line" : "At least one line is required"
            }
            className="-mr-2 shrink-0 px-2.5 text-ink-600"
          >
            <TrashIcon className="size-4" />
            <span className="hidden sm:inline">Remove</span>
          </Button>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field
            id={provider.id}
            label="Provider"
            error={provider.error}
            mark={provider.mark}
          >
            <Select
              id={provider.id}
              value={line.provider}
              invalid={provider.invalid}
              mark={provider.mark}
              aria-describedby={provider["aria-describedby"]}
              onChange={(event) =>
                onFieldChange("provider", event.target.value)
              }
            >
              <option value="">Select provider</option>
              {PROVIDER_IDS.map((id) => (
                <option key={id} value={id}>
                  {PROVIDER_LABELS[id]}
                </option>
              ))}
            </Select>
          </Field>

          <Field
            id={modelId.id}
            label="Current model"
            error={modelId.error}
            mark={modelId.mark}
          >
            <Select
              id={modelId.id}
              value={line.modelId}
              disabled={line.provider === ""}
              invalid={modelId.invalid}
              mark={modelId.mark}
              aria-describedby={modelId["aria-describedby"]}
              onChange={(event) => onFieldChange("modelId", event.target.value)}
            >
              <option value="">
                {line.provider === ""
                  ? "Choose a provider first"
                  : "Select model"}
              </option>
              {MODEL_TIER_IDS.map((tier) => {
                const group = models.filter((model) => model.tier === tier);
                if (group.length === 0) return null;
                return (
                  <optgroup key={tier} label={TIER_LABELS[tier]}>
                    {group.map((model) => (
                      <option key={model.id} value={model.id}>
                        {model.name}
                      </option>
                    ))}
                  </optgroup>
                );
              })}
            </Select>
          </Field>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field
            id={requests.id}
            label="Requests per month"
            error={requests.error}
            mark={requests.mark}
          >
            <Input
              {...numeric("requestsPerMonth", requests, line.requestsPerMonth)}
              suffix="/ month"
              placeholder="e.g. 40,000"
            />
          </Field>
          <Field
            id={input.id}
            label="Avg input tokens"
            error={input.error}
            mark={input.mark}
          >
            <Input
              {...numeric("avgInputTokens", input, line.avgInputTokens)}
              suffix="tokens"
              placeholder="e.g. 1,500"
            />
          </Field>
          <Field
            id={output.id}
            label="Avg output tokens"
            error={output.error}
            mark={output.mark}
          >
            <Input
              {...numeric("avgOutputTokens", output, line.avgOutputTokens)}
              suffix="tokens"
              placeholder="e.g. 400"
            />
          </Field>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field
            id={task.id}
            label="Task type"
            error={task.error}
            mark={task.mark}
          >
            <Select
              id={task.id}
              value={line.taskType}
              invalid={task.invalid}
              mark={task.mark}
              aria-describedby={task["aria-describedby"]}
              onChange={(event) =>
                onFieldChange("taskType", event.target.value)
              }
            >
              <option value="">Select task type</option>
              {TASK_TYPE_IDS.map((id) => (
                <option key={id} value={id}>
                  {TASK_TYPE_LABELS[id]}
                </option>
              ))}
            </Select>
          </Field>

          <div
            role="radiogroup"
            aria-labelledby={`${quality.id}-legend`}
            className="flex flex-col gap-1.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
              <span
                id={`${quality.id}-legend`}
                className="text-sm font-medium text-ink-900"
              >
                Quality requirement
              </span>
              {qualityMark && <MarkBadge mark={qualityMark} />}
            </div>
            <div
              className={cn(
                "grid grid-cols-1 gap-1 rounded-lg border p-1 sm:grid-cols-3",
                quality.invalid
                  ? "border-danger-600"
                  : qualityMark === "inferred"
                    ? "border-amber-700/40 bg-amber-50"
                    : qualityMark === "missing"
                      ? "border-dashed border-ink-400"
                      : "border-line-strong",
              )}
            >
              {QUALITY_OPTIONS.map((option) => {
                const checked = line.quality === option.value;
                return (
                  <label
                    key={option.value}
                    title={option.description}
                    className={cn(
                      "flex min-h-9 cursor-pointer items-center justify-center rounded-md px-2 py-1.5 text-center text-xs leading-tight font-medium transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-1 has-[:focus-visible]:outline-brand-600",
                      checked
                        ? "bg-ink-950 text-white"
                        : "text-ink-700 hover:bg-ink-100/70",
                    )}
                  >
                    <input
                      type="radio"
                      name={`${base}-quality`}
                      value={option.value}
                      checked={checked}
                      onChange={() => onFieldChange("quality", option.value)}
                      aria-describedby={
                        quality.error ? `${quality.id}-error` : undefined
                      }
                      className="sr-only"
                    />
                    {option.label}
                  </label>
                );
              })}
            </div>
            {quality.error && (
              <p
                id={`${quality.id}-error`}
                className="text-xs font-medium text-danger-700"
              >
                {quality.error}
              </p>
            )}
          </div>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field
            id={prefix.id}
            label="Repeated prefix share"
            hint="Share of input that repeats across requests (system prompt, shared context). Used for caching."
            error={prefix.error}
            mark={prefix.mark}
          >
            <Input
              {...numeric("repeatedPrefixPct", prefix, line.repeatedPrefixPct)}
              suffix="%"
              placeholder="0 to 100"
            />
          </Field>
          <Field
            id={batch.id}
            label="Can wait up to 24 hours"
            hint="Share of requests that are not time-sensitive. Used for batch pricing."
            error={batch.error}
            mark={batch.mark}
          >
            <Input
              {...numeric("batchablePct", batch, line.batchablePct)}
              suffix="%"
              placeholder="0 to 100"
            />
          </Field>
        </div>
      </fieldset>
    </Card>
  );
}
