"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { PlusIcon } from "@/components/ui/icons";
import { LIMITS } from "@/lib/schemas/workload";
import type { ExtractedLine } from "@/lib/schemas/intake";
import {
  createEmptyLine,
  validateDraftLines,
  type FieldKey,
} from "@/lib/workload/draft";
import { applyFieldChange } from "@/lib/workload/edit";
import { applyExtraction } from "@/lib/workload/intake-mapping";
import {
  getServerSnapshot,
  getSnapshot,
  resetState,
  subscribe,
  updateState,
} from "@/lib/workload/store";
import { IntakePanel } from "./intake-panel";
import { LineEditor } from "./line-editor";
import { ReviewSummary } from "./review-summary";

const LINES_HEADING_ID = "workload-lines-heading";

function focusLines() {
  const heading = document.getElementById(LINES_HEADING_ID);
  heading?.scrollIntoView({ behavior: "smooth", block: "start" });
  heading?.focus({ preventScroll: true });
}

function BuilderSkeleton() {
  return (
    <div
      className="space-y-6"
      aria-busy="true"
      aria-label="Loading your saved workload"
    >
      <div className="h-64 animate-pulse rounded-2xl bg-ink-100/70 motion-reduce:animate-none" />
      <div className="h-96 animate-pulse rounded-2xl bg-ink-100/70 motion-reduce:animate-none" />
    </div>
  );
}

export function WorkloadBuilder() {
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [reviewRequested, setReviewRequested] = useState(false);

  const validation = useMemo(
    () => (state ? validateDraftLines(state.lines) : null),
    [state],
  );

  if (!state || !validation) return <BuilderSkeleton />;

  const lines = state.lines;
  const atLimit = lines.length >= LIMITS.maxLines;
  const errors = reviewRequested && !validation.ok ? validation.errors : {};

  function handleExtracted(extracted: ExtractedLine[]) {
    const result = applyExtraction(getSnapshot(), extracted);
    updateState(() => result.state);
    setReviewRequested(false);
    requestAnimationFrame(focusLines);
    return { added: result.added, truncated: result.truncated };
  }

  function handleFieldChange(
    lineId: string,
    key: FieldKey | "label",
    value: string,
  ) {
    updateState((current) => ({
      ...current,
      lines: current.lines.map((line) =>
        line.id === lineId ? applyFieldChange(line, key, value) : line,
      ),
    }));
  }

  function handleAddLine() {
    updateState((current) =>
      current.lines.length >= LIMITS.maxLines
        ? current
        : { ...current, lines: [...current.lines, createEmptyLine()] },
    );
  }

  function handleRemoveLine(lineId: string) {
    updateState((current) =>
      current.lines.length <= 1
        ? current
        : {
            ...current,
            lines: current.lines.filter((line) => line.id !== lineId),
          },
    );
  }

  function handleReview() {
    setReviewRequested(true);
    if (!validation || validation.ok) return;
    requestAnimationFrame(() => {
      const firstInvalid = document.querySelector<HTMLElement>(
        '[aria-invalid="true"]',
      );
      firstInvalid?.scrollIntoView({ behavior: "smooth", block: "center" });
      firstInvalid?.focus({ preventScroll: true });
    });
  }

  function handleReset() {
    if (window.confirm("Clear all workload lines and the description?")) {
      resetState();
      setReviewRequested(false);
    }
  }

  return (
    <div className="space-y-8">
      <IntakePanel
        text={state.intakeText}
        onTextChange={(intakeText) =>
          updateState((current) => ({ ...current, intakeText }))
        }
        onExtracted={handleExtracted}
        onUseManual={focusLines}
      />

      <section aria-labelledby={LINES_HEADING_ID} className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2
              id={LINES_HEADING_ID}
              tabIndex={-1}
              className="text-xl font-semibold tracking-tight text-ink-950 outline-none"
            >
              Workload lines
            </h2>
            <p className="mt-1 text-sm text-ink-600">
              One line per distinct workload. Saved automatically in this
              browser.
            </p>
          </div>
          <Button
            variant="ghost"
            onClick={handleReset}
            className="text-ink-600"
          >
            Reset form
          </Button>
        </div>

        {lines.map((line, index) => (
          <LineEditor
            key={line.id}
            index={index}
            line={line}
            errors={errors[line.id]}
            canRemove={lines.length > 1}
            onFieldChange={(key, value) =>
              handleFieldChange(line.id, key, value)
            }
            onRemove={() => handleRemoveLine(line.id)}
          />
        ))}

        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="secondary"
            onClick={handleAddLine}
            disabled={atLimit}
          >
            <PlusIcon className="size-4" />
            Add another line
          </Button>
          {atLimit && (
            <span className="text-xs text-ink-500">
              Maximum of {LIMITS.maxLines} lines reached.
            </span>
          )}
        </div>
      </section>

      <div className="space-y-4 border-t border-line pt-8">
        <div className="flex flex-wrap items-center gap-3">
          <Button size="lg" onClick={handleReview}>
            Validate &amp; confirm workload
          </Button>
          <p className="text-sm text-ink-500">
            Checks every field before any analysis runs.
          </p>
        </div>
        {reviewRequested && <ReviewSummary validation={validation} />}
      </div>
    </div>
  );
}
