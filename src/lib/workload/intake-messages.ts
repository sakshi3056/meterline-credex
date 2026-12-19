import type { IntakeFailureReason } from "@/lib/schemas/intake";

export type IntakeFailure = {
  ok: false;
  reason: IntakeFailureReason;
  message: string;
};

const MESSAGES: Record<IntakeFailureReason, string> = {
  invalid_request:
    "That description could not be read. Check it and try again.",
  payload_too_large: "That description is too long. Shorten it and try again.",
  rate_limited:
    "Too many requests. Please wait a bit, or fill in the form manually.",
  daily_cap:
    "AI intake has reached its daily limit. Please fill in the form manually.",
  not_configured:
    "AI intake is not available right now. Please fill in the form manually.",
  timeout:
    "AI intake took too long. Please try again or fill in the form manually.",
  upstream_error:
    "AI intake is unavailable right now. Please fill in the form manually.",
  invalid_output:
    "AI intake returned something we could not use. Please fill in the form manually.",
  no_workload:
    "We could not find a workload in that description. Add details such as the model, volume and task, or fill in the form manually.",
  network: "Could not reach AI intake. Please fill in the form manually.",
  unavailable:
    "AI intake is temporarily unavailable. Please fill in the form manually.",
};

export function intakeFailure(reason: IntakeFailureReason): IntakeFailure {
  return { ok: false, reason, message: MESSAGES[reason] };
}
