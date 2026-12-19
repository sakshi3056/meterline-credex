import { clientIp } from "@/lib/server/limits";
import {
  dayBucket,
  getQuotaStore,
  hashKey,
  hourBucket,
  secondsToNextHour,
} from "@/lib/server/quota";
import { buildSnapshot, insertReport, reportUrl } from "@/lib/server/reports";
import { supabaseConfig } from "@/lib/server/supabase";
import {
  REPORT_LIMITS,
  reportRequestSchema,
  type ReportFailureReason,
  type ReportResponse,
} from "@/lib/schemas/report";

const IP_LIMIT_PER_HOUR = 10;
const STATUS: Record<ReportFailureReason, number> = {
  invalid_request: 400,
  payload_too_large: 413,
  rate_limited: 429,
  not_priced: 422,
  not_configured: 503,
  unavailable: 503,
};
const MESSAGES: Record<ReportFailureReason, string> = {
  invalid_request: "That workload could not be read. Check it and try again.",
  payload_too_large: "That request is too large.",
  rate_limited: "Too many share links created. Please try again later.",
  not_priced:
    "None of these workloads could be priced from official prices, so there is nothing to share.",
  not_configured:
    "Sharing is not available right now. Your estimate is still on screen.",
  unavailable:
    "We couldn't create the link just now. Nothing was published. Please try again.",
};

function respond(
  body: ReportResponse,
  headers?: Record<string, string>,
): Response {
  return Response.json(body, {
    status: body.ok ? 200 : STATUS[body.reason],
    headers: { "Cache-Control": "no-store", ...headers },
  });
}
function fail(
  reason: ReportFailureReason,
  headers?: Record<string, string>,
): Response {
  return respond({ ok: false, reason, message: MESSAGES[reason] }, headers);
}

export async function POST(request: Request): Promise<Response> {
  if (
    !request.headers
      .get("content-type")
      ?.toLowerCase()
      .startsWith("application/json")
  ) {
    return fail("invalid_request");
  }
  if (
    Number(request.headers.get("content-length") ?? 0) >
    REPORT_LIMITS.maxBodyBytes
  ) {
    return fail("payload_too_large");
  }
  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return fail("invalid_request");
  }
  if (new TextEncoder().encode(raw).length > REPORT_LIMITS.maxBodyBytes) {
    return fail("payload_too_large");
  }
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return fail("invalid_request");
  }
  const parsed = reportRequestSchema.safeParse(json);
  if (!parsed.success) return fail("invalid_request");

  if (!supabaseConfig()) return fail("not_configured");
  const store = getQuotaStore();
  if (!store) return fail("not_configured");

  const now = Date.now();
  try {
    const ok = await store.consume(
      `reports:ip:${hashKey(clientIp(request.headers))}`,
      hourBucket(now),
      IP_LIMIT_PER_HOUR,
    );
    if (!ok) {
      return fail("rate_limited", {
        "Retry-After": String(secondsToNextHour(now)),
      });
    }
  } catch {
    return fail("unavailable");
  }

  const asOf = dayBucket(now);
  const built = buildSnapshot(parsed.data.lines, asOf);
  if (!built.ok) {
    return fail(
      built.reason === "not_priced" ? "not_priced" : "invalid_request",
    );
  }
  try {
    const id = await insertReport(built.snapshot, asOf);
    return respond({ ok: true, id, url: reportUrl(id) });
  } catch {
    return fail("unavailable");
  }
}
