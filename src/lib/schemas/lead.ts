import { z } from "zod";
import { workloadLineSchema, LIMITS } from "./workload";

export const SPEND_BANDS = [
  { value: "lt_1k", label: "Under $1,000" },
  { value: "1k_5k", label: "$1,000 – $5,000" },
  { value: "5k_20k", label: "$5,000 – $20,000" },
  { value: "20k_100k", label: "$20,000 – $100,000" },
  { value: "gt_100k", label: "Over $100,000" },
] as const;
export const ROLES = [
  { value: "engineer", label: "Engineer" },
  { value: "eng_lead", label: "Engineering lead" },
  { value: "founder", label: "Founder" },
  { value: "product", label: "Product" },
  { value: "finance", label: "Finance" },
  { value: "other", label: "Other" },
] as const;

const SPEND_VALUES = SPEND_BANDS.map((b) => b.value) as [string, ...string[]];
const ROLE_VALUES = ROLES.map((r) => r.value) as [string, ...string[]];

export const LEAD_LIMITS = {
  email: 254,
  company: 100,
  /** Raw request body cap in bytes. */
  maxBodyBytes: 48 * 1024,
} as const;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep it under ${max} characters`)
    // Control characters have no place in a name and enable header/log injection.
    .refine(
      (v) => !/[\u0000-\u001f\u007f]/.test(v),
      "Remove special characters",
    )
    .transform((v) => (v === "" ? undefined : v))
    .optional();

export const leadRequestSchema = z.object({
  email: z
    .string({ error: "Enter your email" })
    .trim()
    .toLowerCase()
    .max(LEAD_LIMITS.email, "Email is too long")
    .pipe(z.email("Enter a valid email address")),
  company: optionalText(LEAD_LIMITS.company),
  role: z
    .string()
    .transform((v) => (v === "" ? undefined : v))
    .pipe(
      z.enum(ROLE_VALUES, { error: "Pick a role from the list" }).optional(),
    )
    .optional(),
  spendBand: z
    .string()
    .transform((v) => (v === "" ? undefined : v))
    .pipe(
      z.enum(SPEND_VALUES, { error: "Pick a band from the list" }).optional(),
    )
    .optional(),
  intent: z.enum(["report", "price_alert"], { error: "Invalid request" }),
  wantsCall: z.boolean().optional().default(false),
  consent: z.literal(true, {
    error: "Please confirm you want to receive this email",
  }),
  /** Honeypot: real users never see or fill this field. */
  website: z.string().max(0, "Invalid request").optional(),
  lines: z
    .array(workloadLineSchema)
    .min(1, "Add at least one workload line")
    .max(LIMITS.maxLines, `Use at most ${LIMITS.maxLines} lines`),
});
export type LeadRequest = z.infer<typeof leadRequestSchema>;
export type LeadIntent = LeadRequest["intent"];

export const LEAD_FAILURE_REASONS = [
  "invalid_request",
  "payload_too_large",
  "rate_limited",
  "not_configured",
  "unavailable",
] as const;
export type LeadFailureReason = (typeof LEAD_FAILURE_REASONS)[number];

export type LeadResponse =
  | { ok: true; emailSent: boolean; message: string }
  | {
      ok: false;
      reason: LeadFailureReason;
      message: string;
      fieldErrors?: Record<string, string>;
    };
