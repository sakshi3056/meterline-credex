import { z } from "zod";
import {
  REPORT_FAILURE_REASONS,
  isReportId,
  type ReportResponse,
} from "@/lib/schemas/report";
import type { WorkloadLine } from "@/lib/schemas/workload";

const responseSchema = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true), id: z.string(), url: z.string() }),
  z.object({
    ok: z.literal(false),
    reason: z.enum(REPORT_FAILURE_REASONS),
    message: z.string(),
  }),
]);

const FAILED: ReportResponse = {
  ok: false,
  reason: "unavailable",
  message:
    "Couldn't create the link. Nothing was published. Check your connection and try again.",
};

/** Always resolves. Success is reported only for a well-formed id the server returned. */
export async function createShareLink(
  lines: readonly WorkloadLine[],
  signal?: AbortSignal,
): Promise<ReportResponse> {
  let response: Response;
  try {
    response = await fetch("/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lines }),
      signal,
    });
  } catch {
    return FAILED;
  }
  try {
    const parsed = responseSchema.safeParse(await response.json());
    if (parsed.success) {
      if (parsed.data.ok && !isReportId(parsed.data.id)) return FAILED;
      return parsed.data;
    }
  } catch {
    // fall through
  }
  return FAILED;
}
