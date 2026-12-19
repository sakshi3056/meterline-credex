import { supabaseConfig, supabaseRequest } from "@/lib/server/supabase";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function page(title: string, body: string, status = 200): Response {
  return new Response(
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title><main style="font-family:system-ui,sans-serif;max-width:480px;margin:4rem auto;padding:0 1rem"><h1>${title}</h1>${body}</main>`,
    {
      status,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
      },
    },
  );
}

/** GET only shows a confirm button: mail scanners that prefetch links must not unsubscribe anyone. */
export async function GET(request: Request): Promise<Response> {
  const token = new URL(request.url).searchParams.get("token") ?? "";
  if (!UUID.test(token))
    return page(
      "Invalid link",
      "<p>This unsubscribe link is not valid.</p>",
      400,
    );
  return page(
    "Unsubscribe from Meterline emails",
    `<form method="post" action="/api/unsubscribe"><input type="hidden" name="token" value="${token}"><button type="submit" style="padding:.6rem 1rem">Confirm unsubscribe</button></form>`,
  );
}

export async function POST(request: Request): Promise<Response> {
  let token = "";
  try {
    token = String((await request.formData()).get("token") ?? "");
  } catch {
    return page(
      "Invalid request",
      "<p>This request could not be read.</p>",
      400,
    );
  }
  if (!UUID.test(token))
    return page(
      "Invalid link",
      "<p>This unsubscribe link is not valid.</p>",
      400,
    );
  if (!supabaseConfig()) {
    return page(
      "Unavailable",
      "<p>We can't process this right now. Please try again later.</p>",
      503,
    );
  }
  try {
    await supabaseRequest(`leads?unsubscribe_token=eq.${token}`, {
      method: "PATCH",
      body: { unsubscribed_at: new Date().toISOString() },
    });
  } catch {
    return page(
      "Unavailable",
      "<p>We couldn't update your preference. Nothing changed. Please try again.</p>",
      503,
    );
  }
  return page("You're unsubscribed", "<p>We won't email you again.</p>");
}
