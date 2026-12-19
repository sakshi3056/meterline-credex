import { envValue } from "@/lib/env";
import { analyzeWorkload } from "@/lib/results/analyze";
import { buildDashboard, type Headline } from "@/lib/results/view-model";
import type { LeadRequest } from "@/lib/schemas/lead";
import { buildLeadEmail } from "./email/templates";
import { sendEmail } from "./email/resend";
import { supabaseRequest } from "./supabase";

export interface SavedLead {
  id: string;
  unsubscribeToken: string;
}

export function siteUrl(): string {
  return (envValue("NEXT_PUBLIC_SITE_URL") ?? "http://localhost:3000").replace(
    /\/+$/,
    "",
  );
}

/** Engine run on the server from validated lines; client-sent figures are never trusted. */
export function computeSnapshot(lines: LeadRequest["lines"], asOf: string) {
  const outcome = analyzeWorkload(lines, asOf);
  if (!outcome.ok)
    return { headline: null as Headline | null, savingsMicro: null };
  const dashboard = buildDashboard(outcome.result, outcome.lines);
  const priced = dashboard.mode !== "unpriced";
  return {
    headline: priced ? dashboard.headline : null,
    savingsMicro: priced ? outcome.result.monthlySavings.toString() : null,
  };
}

/** Upserts on (email, intent). Re-signing up is explicit re-consent, so it clears an unsubscribe. */
export async function saveLead(
  lead: LeadRequest,
  asOf: string,
  savingsMicro: string | null,
  fetchImpl?: typeof fetch,
  reportId?: string | null,
): Promise<SavedLead> {
  const rows = await supabaseRequest(
    "leads?on_conflict=email,intent&select=id,unsubscribe_token",
    {
      method: "POST",
      prefer: "resolution=merge-duplicates,return=representation",
      fetchImpl,
      body: {
        email: lead.email,
        company: lead.company ?? null,
        role: lead.role ?? null,
        spend_band: lead.spendBand ?? null,
        intent: lead.intent,
        wants_call: lead.wantsCall,
        workload: { lines: lead.lines },
        savings_monthly_micro: savingsMicro,
        as_of: asOf,
        unsubscribed_at: null,
        report_id: reportId ?? null,
        updated_at: new Date().toISOString(),
      },
    },
  );
  const row = Array.isArray(rows)
    ? (rows[0] as Record<string, unknown> | undefined)
    : undefined;
  if (
    !row ||
    typeof row.id !== "string" ||
    typeof row.unsubscribe_token !== "string"
  ) {
    throw new Error("Lead was not stored");
  }
  return { id: row.id, unsubscribeToken: row.unsubscribe_token };
}

export async function markEmailSent(
  id: string,
  fetchImpl?: typeof fetch,
): Promise<void> {
  try {
    await supabaseRequest(`leads?id=eq.${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: { email_sent_at: new Date().toISOString() },
      fetchImpl,
    });
  } catch {
    // Bookkeeping only; the email itself was already accepted.
  }
}

export async function sendLeadEmail(
  lead: LeadRequest,
  saved: SavedLead,
  headline: Headline | null,
  day: string,
  fetchImpl?: typeof fetch,
  reportLink?: string | null,
): Promise<boolean> {
  const base = siteUrl();
  const unsubscribeUrl = `${base}/api/unsubscribe?token=${saved.unsubscribeToken}`;
  const content = buildLeadEmail({
    intent: lead.intent,
    headline,
    siteUrl: base,
    unsubscribeUrl,
    reportLink: reportLink ?? null,
  });
  const sent = await sendEmail(
    {
      to: lead.email,
      ...content,
      unsubscribeUrl,
      idempotencyKey: `lead-${saved.id}-${day}`,
    },
    fetchImpl,
  );
  if (sent) await markEmailSent(saved.id, fetchImpl);
  return sent;
}
