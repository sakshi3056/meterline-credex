import { runEngine } from "@/lib/engine/engine";
import { makeConfig } from "@/lib/engine/config";
import type { WorkloadResult } from "@/lib/engine/types";
import type { WorkloadLine } from "@/lib/schemas/workload";
import { isIsoDate } from "@/lib/pricing/resolve";

/** Local calendar date as YYYY-MM-DD. Called from event handlers, never render. */
export function isoDateLocal(date: Date): string {
  const y = date.getFullYear().toString().padStart(4, "0");
  const m = (date.getMonth() + 1).toString().padStart(2, "0");
  const d = date.getDate().toString().padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export type AnalyzeOutcome =
  | { ok: true; result: WorkloadResult; lines: readonly WorkloadLine[] }
  | { ok: false; message: string };

/** The only place the UI invokes the engine. Never throws. */
export function analyzeWorkload(
  lines: readonly WorkloadLine[],
  asOf: string,
): AnalyzeOutcome {
  if (lines.length === 0) {
    return { ok: false, message: "There are no workload lines to analyze." };
  }
  if (!isIsoDate(asOf)) {
    return { ok: false, message: "The pricing date is invalid." };
  }
  try {
    return { ok: true, result: runEngine(lines, makeConfig(asOf)), lines };
  } catch {
    return {
      ok: false,
      message: "The cost engine could not process this workload.",
    };
  }
}
