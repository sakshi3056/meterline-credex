import { envInt } from "@/lib/env";
import { envValue } from "@/lib/env";
import {
  DEFAULT_MODEL,
  MAX_COMPLETION_TOKENS,
  extractWorkload,
  isIntakeConfigured,
} from "@/lib/server/intake/extract";
import {
  buildSystemPrompt,
  buildUserMessage,
} from "@/lib/server/intake/prompt";
import { clientIp, createDailyCap } from "@/lib/server/limits";
import {
  dayBucket,
  getQuotaStore,
  hashKey,
  hourBucket,
  secondsToNextHour,
} from "@/lib/server/quota";
import { reserveLlmSpend, worstCaseCostMicro } from "@/lib/server/spend";
import {
  extractionJsonSchema,
  INTAKE_MAX_CHARS,
  intakeRequestSchema,
  type IntakeFailureReason,
  type IntakeResponse,
} from "@/lib/schemas/intake";
import { intakeFailure } from "@/lib/workload/intake-messages";

/** Raw body cap: well above the text limit, far below anything abusive. */
const MAX_BODY_BYTES = INTAKE_MAX_CHARS * 4 + 512;
const RATE_LIMIT_PER_HOUR = 10;
const DEFAULT_DAILY_CAP = 1_000;

const dailyCap = createDailyCap(() =>
  envInt("INTAKE_DAILY_CALL_CAP", DEFAULT_DAILY_CAP),
);

const STATUS: Record<IntakeFailureReason, number> = {
  invalid_request: 400,
  payload_too_large: 413,
  rate_limited: 429,
  daily_cap: 503,
  not_configured: 503,
  timeout: 504,
  upstream_error: 502,
  invalid_output: 502,
  no_workload: 422,
  network: 502,
  unavailable: 503,
};

function respond(
  body: IntakeResponse,
  headers?: Record<string, string>,
): Response {
  const status = body.ok ? 200 : STATUS[body.reason];
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store", ...headers },
  });
}

function fail(
  reason: IntakeFailureReason,
  headers?: Record<string, string>,
): Response {
  return respond(intakeFailure(reason), headers);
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
  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (declaredLength > MAX_BODY_BYTES) return fail("payload_too_large");

  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return fail("invalid_request");
  }
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) {
    return fail("payload_too_large");
  }

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return fail("invalid_request");
  }
  const parsed = intakeRequestSchema.safeParse(json);
  if (!parsed.success) {
    return respond({
      ok: false,
      reason: "invalid_request",
      message: parsed.error.issues[0]?.message ?? "Invalid request",
    });
  }

  // Cheapest checks first; only a request that will really call the LLM
  // consumes the per-IP budget and the daily cap.
  if (!isIntakeConfigured()) return fail("not_configured");

  // Durable, global limits. No store in production means fail closed:
  // we never call the LLM without being able to enforce the spend cap.
  const store = getQuotaStore();
  if (!store) return fail("unavailable");
  const now = Date.now();
  try {
    const ipOk = await store.consume(
      `intake:ip:${hashKey(clientIp(request.headers))}`,
      hourBucket(now),
      RATE_LIMIT_PER_HOUR,
    );
    if (!ipOk) {
      return fail("rate_limited", {
        "Retry-After": String(secondsToNextHour(now)),
      });
    }
    if (!dailyCap.tryConsume()) return fail("daily_cap");
    const modelId = envValue("OPENAI_INTAKE_MODEL") ?? DEFAULT_MODEL;
    const inputBytes = new TextEncoder().encode(
      buildSystemPrompt() +
        JSON.stringify(extractionJsonSchema()) +
        buildUserMessage(parsed.data.description),
    ).length;
    const cost = worstCaseCostMicro({
      modelId,
      inputBytes,
      maxOutputTokens: MAX_COMPLETION_TOKENS,
      asOf: dayBucket(now),
    });
    if (!(await reserveLlmSpend(store, cost, now))) return fail("daily_cap");
  } catch {
    return fail("unavailable");
  }

  const result = await extractWorkload(parsed.data.description);
  return respond(result);
}
