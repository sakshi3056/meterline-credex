import { envValue } from "@/lib/env";

export interface OutgoingEmail {
  to: string;
  subject: string;
  text: string;
  html: string;
  unsubscribeUrl: string;
  /** Prevents duplicate sends if the request is retried. */
  idempotencyKey: string;
}

export function isEmailConfigured(): boolean {
  return Boolean(envValue("RESEND_API_KEY") && envValue("EMAIL_FROM"));
}

/** Sends via Resend. Returns true only if Resend accepted the message. Never throws. */
export async function sendEmail(
  email: OutgoingEmail,
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  const apiKey = envValue("RESEND_API_KEY");
  const from = envValue("EMAIL_FROM");
  if (!apiKey || !from) return false;
  try {
    const response = await fetchImpl("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": email.idempotencyKey,
      },
      body: JSON.stringify({
        from,
        to: [email.to],
        subject: email.subject,
        text: email.text,
        html: email.html,
        headers: {
          "List-Unsubscribe": `<${email.unsubscribeUrl}>`,
        },
      }),
      signal: AbortSignal.timeout(10_000),
    });
    return response.ok;
  } catch {
    return false;
  }
}
