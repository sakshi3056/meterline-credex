import type { Headline } from "@/lib/results/view-model";
import type { LeadIntent } from "@/lib/schemas/lead";

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export interface EmailContent {
  subject: string;
  text: string;
  html: string;
}

/**
 * `headline` is null when no line could be priced: we then send no figures.
 * Nothing user-supplied except the recipient address is interpolated.
 */
export function buildLeadEmail(input: {
  intent: LeadIntent;
  headline: Headline | null;
  siteUrl: string;
  unsubscribeUrl: string;
  /** Public report URL, when one was created. */
  reportLink?: string | null;
}): EmailContent {
  const { intent, headline, siteUrl, unsubscribeUrl, reportLink } = input;
  const link = reportLink ?? `${siteUrl}/analyze/results`;
  const estimate = headline
    ? `Estimated monthly savings: ${headline.monthlySavings} (${headline.savingsPct} of ${headline.monthlyBaseline}). Of that, ${headline.providerPricedSavings} is from official provider pricing and ${headline.meterlineAssumedSavings} is the assumed Meterline committed-capacity discount. This is an estimate, not a quote.`
    : "We could not price this workload from official prices, so we have no savings figure to share.";
  const intro =
    intent === "price_alert"
      ? "You asked to be told when prices change for your stack. We saved the models and volumes from your estimate."
      : "Here is a summary of the estimate you just ran.";
  const alertNote =
    intent === "price_alert"
      ? "We have not automated price monitoring yet. When we update provider prices, we will email you if they affect your stack."
      : "";
  const reopen = reportLink
    ? `Your report (anyone with this link can view the models, volumes and savings, but not your email or company): ${link}`
    : `Your workload is saved in your browser, so this link opens your latest results on the same device: ${link}`;
  const text = [
    intro,
    "",
    estimate,
    alertNote,
    "",
    reopen,
    "",
    `Unsubscribe: ${unsubscribeUrl}`,
    "Meterline is a fictional company created for an assignment.",
  ]
    .filter((line, i, all) => line !== "" || all[i - 1] !== "")
    .join("\n");
  const html = `<div style="font-family:system-ui,sans-serif;max-width:560px;margin:auto;color:#1b2026">
<h1 style="font-size:20px">${intent === "price_alert" ? "You're on the price-change list" : "Your Meterline estimate"}</h1>
<p>${escapeHtml(intro)}</p>
<p>${escapeHtml(estimate)}</p>
${alertNote ? `<p>${escapeHtml(alertNote)}</p>` : ""}
<p><a href="${escapeHtml(link)}">Open your ${reportLink ? "report" : "results"}</a><br><small>${reportLink ? "Anyone with this link can view the models, volumes and savings, never your email or company." : "Your workload is saved in your browser, so the link works on the same device."}</small></p>
<hr><p style="font-size:12px;color:#505862"><a href="${escapeHtml(unsubscribeUrl)}">Unsubscribe</a> · Meterline is a fictional company created for an assignment.</p>
</div>`;
  return {
    subject:
      intent === "price_alert"
        ? "You're on the Meterline price-change list"
        : "Your Meterline cost estimate",
    text,
    html,
  };
}
