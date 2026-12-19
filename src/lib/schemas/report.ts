import { z } from "zod";
import { workloadLineSchema, LIMITS } from "./workload";
import type { Dashboard } from "@/lib/results/view-model";

/** 16 random bytes, base64url: 128 bits, 22 characters. */
export const REPORT_ID_PATTERN = /^[A-Za-z0-9_-]{22}$/;
export function isReportId(value: unknown): value is string {
  return typeof value === "string" && REPORT_ID_PATTERN.test(value);
}

export const REPORT_LIMITS = { maxBodyBytes: 48 * 1024 } as const;

export const reportRequestSchema = z.object({
  lines: z
    .array(workloadLineSchema)
    .min(1, "Add at least one workload line")
    .max(LIMITS.maxLines, `Use at most ${LIMITS.maxLines} lines`),
});

export const REPORT_FAILURE_REASONS = [
  "invalid_request",
  "payload_too_large",
  "rate_limited",
  "not_priced",
  "not_configured",
  "unavailable",
] as const;
export type ReportFailureReason = (typeof REPORT_FAILURE_REASONS)[number];

export type ReportResponse =
  | { ok: true; id: string; url: string }
  | { ok: false; reason: ReportFailureReason; message: string };

/** What is stored and shown publicly. Version it so old rows can be recognised. */
export interface ReportSnapshot {
  version: 1;
  dashboard: Dashboard;
}

/** Cheap shape guard for rows read back from storage; wrong shapes render as "not found". */
export function isReportSnapshot(value: unknown): value is ReportSnapshot {
  if (typeof value !== "object" || value === null) return false;
  const v = value as { version?: unknown; dashboard?: unknown };
  if (v.version !== 1) return false;
  const d = v.dashboard as Partial<Dashboard> | null | undefined;
  return (
    typeof d === "object" &&
    d !== null &&
    typeof d.asOf === "string" &&
    typeof d.headline?.monthlySavings === "string" &&
    typeof d.headline?.savingsPct === "string" &&
    Array.isArray(d.lines) &&
    Array.isArray(d.levers) &&
    Array.isArray(d.assumptions) &&
    Array.isArray(d.unpriced)
  );
}
