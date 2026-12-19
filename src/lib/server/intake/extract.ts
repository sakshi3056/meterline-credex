import {
  extractionJsonSchema,
  extractionSchema,
  normalizeExtraction,
  type ExtractedLine,
  type IntakeFailureReason,
} from "@/lib/schemas/intake";
import { envValue } from "@/lib/env";
import { intakeFailure } from "@/lib/workload/intake-messages";
import { buildSystemPrompt, buildUserMessage } from "./prompt";

const OPENAI_URL = "https://api.openai.com/v1/chat/completions";
export const DEFAULT_MODEL = "gpt-6-luna";
const DEFAULT_TIMEOUT_MS = 20_000;
/** Hard ceiling on generated tokens per call, part of the cost bound. */
export const MAX_COMPLETION_TOKENS = 2_500;

export type ExtractionResult =
  | { ok: true; lines: ExtractedLine[]; notes: string }
  | { ok: false; reason: IntakeFailureReason; message: string };

export interface ExtractOptions {
  apiKey?: string;
  model?: string;
  /** "omit" leaves the parameter out. Defaults to "none" (supported by the default model). */
  reasoningEffort?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export function isIntakeConfigured(
  apiKey = envValue("OPENAI_API_KEY"),
): boolean {
  return typeof apiKey === "string" && apiKey.trim().length > 0;
}

interface ChatCompletionBody {
  choices?: Array<{
    message?: { content?: string | null; refusal?: string | null };
  }>;
}

/**
 * Calls the LLM once and returns validated, normalised workload lines.
 * Never throws: every failure mode maps to a user-safe reason so the caller
 * can fall back to the manual form. The API key stays on the server.
 */
export async function extractWorkload(
  description: string,
  options: ExtractOptions = {},
): Promise<ExtractionResult> {
  const apiKey = options.apiKey ?? envValue("OPENAI_API_KEY");
  if (!isIntakeConfigured(apiKey)) return intakeFailure("not_configured");

  const model =
    options.model ?? envValue("OPENAI_INTAKE_MODEL") ?? DEFAULT_MODEL;
  const effort =
    options.reasoningEffort ??
    envValue("OPENAI_INTAKE_REASONING_EFFORT") ??
    "none";
  const doFetch = options.fetchImpl ?? fetch;

  const payload: Record<string, unknown> = {
    model,
    messages: [
      { role: "system", content: buildSystemPrompt() },
      { role: "user", content: buildUserMessage(description) },
    ],
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "workload_extraction",
        strict: true,
        schema: extractionJsonSchema(),
      },
    },
    max_completion_tokens: MAX_COMPLETION_TOKENS,
    store: false,
  };
  if (effort !== "omit") payload.reasoning_effort = effort;

  let response: Response;
  try {
    response = await doFetch(OPENAI_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
    });
  } catch (error) {
    const timedOut =
      error instanceof DOMException &&
      (error.name === "TimeoutError" || error.name === "AbortError");
    return intakeFailure(timedOut ? "timeout" : "upstream_error");
  }

  if (!response.ok) return intakeFailure("upstream_error");

  let body: ChatCompletionBody;
  try {
    body = (await response.json()) as ChatCompletionBody;
  } catch {
    return intakeFailure("invalid_output");
  }

  const content = body.choices?.[0]?.message?.content;
  if (typeof content !== "string" || content.trim() === "") {
    return intakeFailure("invalid_output");
  }

  let json: unknown;
  try {
    json = JSON.parse(content);
  } catch {
    return intakeFailure("invalid_output");
  }

  const parsed = extractionSchema.safeParse(json);
  if (!parsed.success) return intakeFailure("invalid_output");

  const normalised = normalizeExtraction(parsed.data);
  if (normalised.lines.length === 0) return intakeFailure("no_workload");
  return { ok: true, lines: normalised.lines, notes: normalised.notes };
}
