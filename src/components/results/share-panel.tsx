"use client";

import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { createShareLink } from "@/lib/results/share-client";
import type { WorkloadLine } from "@/lib/schemas/workload";

type Status =
  | { kind: "idle" }
  | { kind: "creating" }
  | { kind: "done"; url: string }
  | { kind: "error"; message: string };

export function SharePanel({ lines }: { lines: readonly WorkloadLine[] }) {
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [copied, setCopied] = useState<"yes" | "failed" | null>(null);

  async function create() {
    if (status.kind === "creating") return;
    setStatus({ kind: "creating" });
    const result = await createShareLink(lines);
    setStatus(
      result.ok
        ? { kind: "done", url: result.url }
        : { kind: "error", message: result.message },
    );
  }

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied("yes");
    } catch {
      setCopied("failed");
    }
  }

  return (
    <Card className="p-5 sm:p-6" role="region" aria-labelledby="share-heading">
      <h2 id="share-heading" className="text-lg font-semibold text-ink-950">
        Share this report
      </h2>
      <p className="mt-1 text-sm text-ink-600">
        Creates a public link that anyone can open on any device. It shows
        models, volumes, savings and recommendations. Your workload names, email
        and company are never included. Anyone with the link can view it, so
        share it only with people you trust.
      </p>
      {status.kind === "done" ? (
        <div className="mt-4 space-y-2">
          <label
            htmlFor="share-url"
            className="text-sm font-medium text-ink-900"
          >
            Public link
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="share-url"
              readOnly
              value={status.url}
              onFocus={(e) => e.currentTarget.select()}
              className="h-10 w-full rounded-lg border border-line-strong bg-paper px-3 text-sm text-ink-900"
            />
            <Button variant="secondary" onClick={() => copy(status.url)}>
              Copy link
            </Button>
          </div>
          <p role="status" className="text-xs text-ink-600">
            {copied === "yes" && "Link copied."}
            {copied === "failed" &&
              "Couldn't copy automatically. Select the link and copy it."}
          </p>
        </div>
      ) : (
        <div className="mt-4">
          <Button
            onClick={create}
            disabled={status.kind === "creating"}
            aria-busy={status.kind === "creating"}
          >
            {status.kind === "creating"
              ? "Creating link…"
              : "Create public link"}
          </Button>
        </div>
      )}
      {status.kind === "error" && (
        <Alert tone="error" title="No link created" className="mt-4">
          {status.message}
        </Alert>
      )}
    </Card>
  );
}
