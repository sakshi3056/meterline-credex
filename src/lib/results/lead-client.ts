import { z } from "zod";
import {
  LEAD_FAILURE_REASONS,
  type LeadIntent,
  type LeadResponse,
} from "@/lib/schemas/lead";
import type { WorkloadLine } from "@/lib/schemas/workload";

const responseSchema = z.discriminatedUnion("ok", [
  z.object({
    ok: z.literal(true),
    emailSent: z.boolean(),
    message: z.string(),
  }),
  z.object({
    ok: z.literal(false),
    reason: z.enum(LEAD_FAILURE_REASONS),
    message: z.string(),
    fieldErrors: z.record(z.string(), z.string()).optional(),
  }),
]);

export interface LeadFormValues {
  email: string;
  company: string;
  role: string;
  spendBand: string;
  wantsCall: boolean;
  consent: boolean;
}

/** Always resolves; the UI only reports success when the server confirms it stored the lead. */
export async function submitLead(
  values: LeadFormValues,
  intent: LeadIntent,
  lines: readonly WorkloadLine[],
  honeypot: string,
  signal?: AbortSignal,
): Promise<LeadResponse> {
  let response: Response;
  try {
    response = await fetch("/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...values,
        intent,
        lines,
        website: honeypot,
      }),
      signal,
    });
  } catch {
    return {
      ok: false,
      reason: "unavailable",
      message:
        "Couldn't reach the server. Nothing was saved. Check your connection and try again.",
    };
  }
  try {
    const parsed = responseSchema.safeParse(await response.json());
    if (parsed.success) return parsed.data;
  } catch {
    // fall through
  }
  return {
    ok: false,
    reason: "unavailable",
    message:
      "Unexpected response. Nothing was confirmed as saved. Please try again.",
  };
}

/** Quick client-side check so obvious mistakes never cost a request. The server re-validates everything. */
export function validateLeadValues(
  values: LeadFormValues,
): Record<string, string> {
  const errors: Record<string, string> = {};
  const email = values.email.trim();
  if (email === "") errors.email = "Enter your email";
  else if (!z.email().safeParse(email).success || email.length > 254) {
    errors.email = "Enter a valid email address";
  }
  if (values.company.trim().length > 100) {
    errors.company = "Keep it under 100 characters";
  }
  if (!values.consent) {
    errors.consent = "Please confirm you want to receive this email";
  }
  return errors;
}
