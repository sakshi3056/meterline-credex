import {
  intakeResponseSchema,
  type IntakeResponse,
} from "@/lib/schemas/intake";
import { intakeFailure } from "./intake-messages";

/**
 * Calls the intake API and re-validates the response shape, so the UI never
 * trusts the network. Always resolves: failures come back as `ok: false`.
 */
export async function requestIntake(
  description: string,
  signal?: AbortSignal,
): Promise<IntakeResponse> {
  let response: Response;
  try {
    response = await fetch("/api/intake", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ description }),
      signal,
    });
  } catch {
    return intakeFailure("network");
  }

  let json: unknown;
  try {
    json = await response.json();
  } catch {
    return intakeFailure("upstream_error");
  }

  const parsed = intakeResponseSchema.safeParse(json);
  return parsed.success ? parsed.data : intakeFailure("invalid_output");
}
