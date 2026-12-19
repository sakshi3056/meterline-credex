"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/field";
import {
  submitLead,
  validateLeadValues,
  type LeadFormValues,
} from "@/lib/results/lead-client";
import { ROLES, SPEND_BANDS, type LeadIntent } from "@/lib/schemas/lead";
import type { WorkloadLine } from "@/lib/schemas/workload";

const EMPTY: LeadFormValues = {
  email: "",
  company: "",
  role: "",
  spendBand: "",
  wantsCall: false,
  consent: false,
};

type Status =
  | { kind: "idle" }
  | { kind: "submitting" }
  | { kind: "done"; emailSent: boolean; message: string }
  | { kind: "error"; message: string };

interface LeadFormProps {
  intent: LeadIntent;
  lines: readonly WorkloadLine[];
  title: string;
  description: string;
  submitLabel: string;
  consentLabel: string;
  /** Offer a "talk to Meterline" checkbox (high-savings users). */
  offerCall?: boolean;
}

export function LeadForm({
  intent,
  lines,
  title,
  description,
  submitLabel,
  consentLabel,
  offerCall = false,
}: LeadFormProps) {
  const uid = useId();
  const [values, setValues] = useState<LeadFormValues>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const honeypot = useRef<HTMLInputElement>(null);
  const id = (name: string) => `${uid}-${name}`;
  const set = <K extends keyof LeadFormValues>(k: K, v: LeadFormValues[K]) =>
    setValues((current) => ({ ...current, [k]: v }));

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (status.kind === "submitting") return;
    const local = validateLeadValues(values);
    setErrors(local);
    if (Object.keys(local).length > 0) return;
    setStatus({ kind: "submitting" });
    const result = await submitLead(
      values,
      intent,
      lines,
      honeypot.current?.value ?? "",
    );
    if (result.ok) {
      setStatus({
        kind: "done",
        emailSent: result.emailSent,
        message: result.message,
      });
      return;
    }
    setErrors(result.fieldErrors ?? {});
    setStatus({ kind: "error", message: result.message });
  }

  if (status.kind === "done") {
    return (
      <Alert
        tone={status.emailSent ? "success" : "warning"}
        title={status.emailSent ? "You're on the list" : "Saved"}
      >
        {status.message}
      </Alert>
    );
  }

  return (
    <Card className="p-5 sm:p-6" role="region" aria-labelledby={id("title")}>
      <h3 id={id("title")} className="text-lg font-semibold text-ink-950">
        {title}
      </h3>
      <p className="mt-1 text-sm text-ink-600">{description}</p>
      <form
        onSubmit={onSubmit}
        noValidate
        className="mt-4 grid gap-4 sm:grid-cols-2"
      >
        <Field
          id={id("email")}
          label="Work email"
          error={errors.email}
          className="sm:col-span-2"
        >
          <Input
            id={id("email")}
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            value={values.email}
            invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? `${id("email")}-error` : undefined}
            onChange={(e) => set("email", e.target.value)}
          />
        </Field>
        <Field
          id={id("company")}
          label="Company (optional)"
          error={errors.company}
        >
          <Input
            id={id("company")}
            autoComplete="organization"
            maxLength={100}
            value={values.company}
            invalid={Boolean(errors.company)}
            onChange={(e) => set("company", e.target.value)}
          />
        </Field>
        <Field id={id("role")} label="Role (optional)" error={errors.role}>
          <Select
            id={id("role")}
            value={values.role}
            onChange={(e) => set("role", e.target.value)}
          >
            <option value="">Select…</option>
            {ROLES.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          id={id("band")}
          label="Monthly LLM spend (optional)"
          error={errors.spendBand}
          className="sm:col-span-2"
        >
          <Select
            id={id("band")}
            value={values.spendBand}
            onChange={(e) => set("spendBand", e.target.value)}
          >
            <option value="">Select…</option>
            {SPEND_BANDS.map((b) => (
              <option key={b.value} value={b.value}>
                {b.label}
              </option>
            ))}
          </Select>
        </Field>
        {/* Honeypot: hidden from people and assistive tech; bots fill it in. */}
        <div
          aria-hidden="true"
          className="absolute -left-[9999px] h-0 w-0 overflow-hidden"
        >
          <label>
            Website
            <input
              ref={honeypot}
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              defaultValue=""
            />
          </label>
        </div>
        {offerCall && (
          <label className="flex items-start gap-2 text-sm text-ink-800 sm:col-span-2">
            <input
              type="checkbox"
              className="mt-0.5 size-4"
              checked={values.wantsCall}
              onChange={(e) => set("wantsCall", e.target.checked)}
            />
            I&apos;d also like a call with Meterline about committed capacity.
          </label>
        )}
        <div className="sm:col-span-2">
          <label className="flex items-start gap-2 text-sm text-ink-800">
            <input
              type="checkbox"
              className="mt-0.5 size-4"
              checked={values.consent}
              aria-invalid={errors.consent ? true : undefined}
              aria-describedby={
                errors.consent ? id("consent-error") : undefined
              }
              onChange={(e) => set("consent", e.target.checked)}
            />
            {consentLabel}
          </label>
          {errors.consent && (
            <p
              id={id("consent-error")}
              className="mt-1 text-xs font-medium text-danger-700"
            >
              {errors.consent}
            </p>
          )}
        </div>
        {status.kind === "error" && (
          <Alert tone="error" title="Not saved" className="sm:col-span-2">
            {status.message}
          </Alert>
        )}
        <div className="sm:col-span-2">
          <Button
            type="submit"
            disabled={status.kind === "submitting"}
            aria-busy={status.kind === "submitting"}
          >
            {status.kind === "submitting" ? "Saving…" : submitLabel}
          </Button>
          <p className="mt-2 text-xs text-ink-500">
            We store your email and the models and volumes from this estimate.
            Unsubscribe any time from the email.
          </p>
        </div>
      </form>
    </Card>
  );
}
