import { randomBytes } from "node:crypto";
import { analyzeWorkload } from "@/lib/results/analyze";
import { buildDashboard } from "@/lib/results/view-model";
import {
  isReportId,
  isReportSnapshot,
  type ReportSnapshot,
} from "@/lib/schemas/report";
import type { WorkloadLine } from "@/lib/schemas/workload";
import { siteUrl } from "./leads";
import { supabaseRequest } from "./supabase";

export function newReportId(): string {
  return randomBytes(16).toString("base64url");
}

export function reportUrl(id: string): string {
  return `${siteUrl()}/r/${id}`;
}

/**
 * Public reports never carry anything the visitor typed as free text: labels
 * (which may name a company or product) and client ids are replaced.
 */
export function sanitizeLines(lines: readonly WorkloadLine[]): WorkloadLine[] {
  return lines.map((line, index) => ({
    ...line,
    id: `line-${index + 1}`,
    label: `Workload ${index + 1}`,
  }));
}

export type BuildResult =
  | { ok: true; snapshot: ReportSnapshot }
  | { ok: false; reason: "not_priced" | "invalid" };

/** Runs the engine on sanitized lines; the stored snapshot is display-only data. */
export function buildSnapshot(
  lines: readonly WorkloadLine[],
  asOf: string,
): BuildResult {
  const safe = sanitizeLines(lines);
  const outcome = analyzeWorkload(safe, asOf);
  if (!outcome.ok) return { ok: false, reason: "invalid" };
  const dashboard = buildDashboard(outcome.result, outcome.lines);
  if (dashboard.mode === "unpriced") return { ok: false, reason: "not_priced" };
  return { ok: true, snapshot: { version: 1, dashboard } };
}

export async function insertReport(
  snapshot: ReportSnapshot,
  asOf: string,
  fetchImpl?: typeof fetch,
): Promise<string> {
  const id = newReportId();
  await supabaseRequest("reports", {
    method: "POST",
    prefer: "return=minimal",
    fetchImpl,
    body: { id, snapshot, as_of: asOf },
  });
  return id;
}

export type ReportLookup =
  | { status: "found"; snapshot: ReportSnapshot; createdAt: string }
  | { status: "not_found" }
  | { status: "unavailable" };

/** Never throws. Invalid ids short-circuit before any query is built. */
export async function getReport(
  id: string,
  fetchImpl?: typeof fetch,
): Promise<ReportLookup> {
  if (!isReportId(id)) return { status: "not_found" };
  try {
    const rows = await supabaseRequest(
      `reports?id=eq.${id}&select=snapshot,created_at&limit=1`,
      { method: "GET", fetchImpl },
    );
    const row = Array.isArray(rows)
      ? (rows[0] as { snapshot?: unknown; created_at?: unknown } | undefined)
      : undefined;
    if (!row) return { status: "not_found" };
    if (!isReportSnapshot(row.snapshot)) return { status: "not_found" };
    return {
      status: "found",
      snapshot: row.snapshot,
      createdAt: typeof row.created_at === "string" ? row.created_at : "",
    };
  } catch {
    return { status: "unavailable" };
  }
}
