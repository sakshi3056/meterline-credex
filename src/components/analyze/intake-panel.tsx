"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Textarea } from "@/components/ui/field";
import { SparkIcon } from "@/components/ui/icons";
import {
  INTAKE_MAX_CHARS,
  INTAKE_MIN_CHARS,
  type ExtractedLine,
} from "@/lib/schemas/intake";
import { requestIntake } from "@/lib/workload/intake-client";

const EXAMPLE =
  "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.";

type Status =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "success"; added: number; truncated: boolean; notes: string };

interface IntakePanelProps {
  text: string;
  onTextChange: (text: string) => void;
  /** Applies extracted lines to the form and reports how many were added. */
  onExtracted: (lines: ExtractedLine[]) => {
    added: number;
    truncated: boolean;
  };
  /** Moves the user to the manual form (used by the fallback message). */
  onUseManual: () => void;
}

export function IntakePanel({
  text,
  onTextChange,
  onExtracted,
  onUseManual,
}: IntakePanelProps) {
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const abortRef = useRef<AbortController | null>(null);
  const id = useId();
  const textId = `${id}-text`;

  useEffect(() => () => abortRef.current?.abort(), []);

  const trimmedLength = text.trim().length;
  const loading = status.kind === "loading";
  const canSubmit = trimmedLength >= INTAKE_MIN_CHARS && !loading;

  async function handleExtract() {
    if (!canSubmit) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setStatus({ kind: "loading" });

    const result = await requestIntake(text, controller.signal);
    if (controller.signal.aborted) return;

    if (!result.ok) {
      setStatus({ kind: "error", message: result.message });
      return;
    }
    const { added, truncated } = onExtracted(result.lines);
    setStatus({ kind: "success", added, truncated, notes: result.notes });
  }

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
          <SparkIcon />
        </span>
        <div>
          <h2 className="text-lg font-semibold text-ink-950">
            Describe it in plain English
          </h2>
          <p className="mt-1 text-sm text-ink-600">
            Optional. We turn your description into workload lines you can
            review and edit below. Nothing is calculated until you confirm the
            values.
          </p>
        </div>
      </div>

      <div className="mt-5">
        <Field
          id={textId}
          label="Your workload"
          hint="Mention the model, volume, prompt length and what the task is. Please don't include secrets or personal data: the text is sent to an AI service."
        >
          <Textarea
            id={textId}
            rows={4}
            maxLength={INTAKE_MAX_CHARS}
            value={text}
            disabled={loading}
            onChange={(event) => onTextChange(event.target.value)}
            aria-describedby={`${textId}-hint`}
            placeholder="e.g. A support chatbot on GPT-4o handling 40k chats a month, plus a nightly job that summarises tickets…"
          />
        </Field>
        <div className="mt-2 flex items-center justify-between text-xs text-ink-500">
          <button
            type="button"
            onClick={() => onTextChange(EXAMPLE)}
            disabled={loading}
            className="rounded font-medium text-brand-700 underline-offset-2 hover:underline disabled:opacity-50"
          >
            Use an example
          </button>
          <span className="tabular" aria-live="off">
            {text.length.toLocaleString("en-US")} /{" "}
            {INTAKE_MAX_CHARS.toLocaleString("en-US")}
          </span>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button
          onClick={handleExtract}
          disabled={!canSubmit}
          aria-busy={loading}
        >
          {loading ? "Extracting…" : "Extract workload lines"}
        </Button>
        {trimmedLength < INTAKE_MIN_CHARS && !loading && (
          <span className="text-xs text-ink-500">
            Write at least {INTAKE_MIN_CHARS} characters.
          </span>
        )}
      </div>

      <div className="mt-4 empty:hidden">
        {status.kind === "error" && (
          <Alert tone="error" title="We couldn't extract your workload">
            <p>{status.message}</p>
            <button
              type="button"
              onClick={onUseManual}
              className="mt-2 rounded font-medium underline underline-offset-2"
            >
              Go to the manual form
            </button>
          </Alert>
        )}
        {status.kind === "success" && (
          <Alert
            tone="warning"
            title={`${status.added} ${status.added === 1 ? "line" : "lines"} added. Please review them.`}
          >
            <p>
              Highlighted fields marked “Inferred” are the AI&apos;s estimates,
              and “Needs input” fields could not be found. Edit anything that
              looks wrong.
            </p>
            {status.notes && (
              <p className="mt-2">Assumptions: {status.notes}</p>
            )}
            {status.truncated && (
              <p className="mt-2 font-medium">
                Some lines were not added because the form holds at most 10
                lines.
              </p>
            )}
          </Alert>
        )}
      </div>
    </Card>
  );
}
