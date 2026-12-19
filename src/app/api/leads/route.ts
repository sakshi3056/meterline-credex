import { isEmailConfigured } from "@/lib/server/email/resend";
import { computeSnapshot, saveLead, sendLeadEmail } from "@/lib/server/leads";
import { buildSnapshot, insertReport, reportUrl } from "@/lib/server/reports";
import {
  dayBucket,
  getQuotaStore,
  hashKey,
  hourBucket,
  secondsToNextHour,
} from "@/lib/server/quota";
import { clientIp } from "@/lib/server/limits";
import { supabaseConfig } from "@/lib/server/supabase";
import {
  LEAD_LIMITS,
  leadRequestSchema,
  type LeadFailureReason,
  type LeadResponse,
} from "@/lib/schemas/lead";

const IP_LIMIT_PER_HOUR = 5;
const EMAIL_LIMIT_PER_DAY = 3;

const STATUS: Record<LeadFailureReason, number> = {
  invalid_request: 400,
  payload_too_large: 413,
  rate_limited: 429,
  not_configured: 503,
  unavailable: 503,
};
const MESSAGES: Record<LeadFailureReason, string> = {
  invalid_request: "Please check the highlighted fields and try again.",
  payload_too_large: "That request is too large.",
  rate_limited: "Too many sign-ups. Please try again later.",
  not_configured:
    "Saving reports is not available right now. Your estimate is still on screen.",
  unavailable:
    "We couldn't save that just now. Nothing was stored. Please try again in a moment.",
};

function respond(
  body: LeadResponse,
  headers?: Record<string, string>,
): Response {
  return Response.json(body, {
    status: body.ok ? 200 : STATUS[body.reason],
    headers: { "Cache-Control": "no-store", ...headers },
  });
}
function fail(
  reason: LeadFailureReason,
  extra?: {
    fieldErrors?: Record<string, string>;
    headers?: Record<string, string>;
  },
): Response {
  return respond(
    {
      ok: false,
      reason,
      message: MESSAGES[reason],
      fieldErrors: extra?.fieldErrors,
    },
    extra?.headers,
  );
}

export async function POST(request: Request): Promise<Response> {
  // Requiring JSON forces a CORS preflight for cross-site pages, which we never
  // approve, so another site cannot sign people up from their browsers.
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
    LEAD_LIMITS.maxBodyBytes
  ) {
    return fail("payload_too_large");
  }
  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return fail("invalid_request");
  }
  if (new TextEncoder().encode(raw).length > LEAD_LIMITS.maxBodyBytes) {
    return fail("payload_too_large");
  }
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return fail("invalid_request");
  }
  const parsed = leadRequestSchema.safeParse(json);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "request");
      fieldErrors[key] ??= issue.message;
    }
    return fail("invalid_request", { fieldErrors });
  }
  const lead = parsed.data;

  // Nothing is stored without a database, and we never pretend otherwise.
  if (!supabaseConfig()) return fail("not_configured");
  const store = getQuotaStore();
  if (!store) return fail("not_configured");

  const now = Date.now();
  try {
    const ipOk = await store.consume(
      `leads:ip:${hashKey(clientIp(request.headers))}`,
      hourBucket(now),
      IP_LIMIT_PER_HOUR,
    );
    if (!ipOk) {
      return fail("rate_limited", {
        headers: { "Retry-After": String(secondsToNextHour(now)) },
      });
    }
    // Stops us being used to mail one address repeatedly.
    const emailOk = await store.consume(
      `leads:email:${hashKey(lead.email)}`,
      dayBucket(now),
      EMAIL_LIMIT_PER_DAY,
    );
    if (!emailOk) return fail("rate_limited");
  } catch {
    return fail("unavailable");
  }

  const day = dayBucket(now);
  const snapshot = computeSnapshot(lead.lines, day);
  // Best effort: a failed report must not lose the lead; the email then
  // falls back to the same-browser link.
  let reportId: string | null = null;
  const built = buildSnapshot(lead.lines, day);
  if (built.ok) {
    try {
      reportId = await insertReport(built.snapshot, day);
    } catch {
      reportId = null;
    }
  }
  let saved;
  try {
    saved = await saveLead(
      lead,
      day,
      snapshot.savingsMicro,
      undefined,
      reportId,
    );
  } catch {
    return fail("unavailable");
  }

  const emailSent = isEmailConfigured()
    ? await sendLeadEmail(
        lead,
        saved,
        snapshot.headline,
        day,
        undefined,
        reportId ? reportUrl(reportId) : null,
      )
    : false;
  return respond({
    ok: true,
    emailSent,
    message: emailSent
      ? "Saved. Check your inbox for a confirmation."
      : "Saved, but we couldn't send the confirmation email. Your details are stored.",
  });
}
