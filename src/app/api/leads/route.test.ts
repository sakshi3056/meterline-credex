import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Post = (request: Request) => Promise<Response>;
interface Call {
  url: string;
  init: RequestInit;
}

const LINE = {
  id: "l1",
  label: "Support bot",
  provider: "openai",
  modelId: "gpt-6.3-astra",
  requestsPerMonth: 400_000,
  avgInputTokens: 1_500,
  avgOutputTokens: 400,
  taskType: "chat",
  quality: "good_enough",
  repeatedPrefixPct: 60,
  batchablePct: 20,
};
const VALID = {
  email: "Dev@Example.com ",
  company: "Acme",
  role: "engineer",
  spendBand: "5k_20k",
  intent: "report",
  consent: true,
  lines: [LINE],
};

let calls: Call[];
let quotaAllowed: boolean;
let dbOk: boolean;
let emailOk: boolean;
let reportOk: boolean;

function mockFetch() {
  calls = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      if (url.includes("/rpc/consume_quota")) {
        return Response.json(quotaAllowed);
      }
      if (url.includes("/rest/v1/reports")) {
        return reportOk
          ? new Response(null, { status: 201 })
          : new Response("boom", { status: 500 });
      }
      if (url.includes("/rest/v1/leads")) {
        if (init.method === "PATCH") return new Response(null, { status: 204 });
        return dbOk
          ? Response.json(
              [
                {
                  id: "lead-1",
                  unsubscribe_token: "11111111-2222-3333-4444-555555555555",
                },
              ],
              { status: 201 },
            )
          : new Response("boom", { status: 500 });
      }
      if (url.includes("api.resend.com")) {
        return emailOk
          ? Response.json({ id: "e1" })
          : new Response("no", { status: 422 });
      }
      throw new Error(`unexpected ${url}`);
    }),
  );
}

async function load(): Promise<Post> {
  vi.resetModules();
  return (await import("./route")).POST;
}
function post(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request("http://localhost/api/leads", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": "7.7.7.7",
      ...headers,
    },
  });
}

beforeEach(() => {
  quotaAllowed = true;
  dbOk = true;
  emailOk = true;
  reportOk = true;
  vi.stubEnv("SUPABASE_URL", "https://proj.supabase.co");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-secret");
  vi.stubEnv("RESEND_API_KEY", "re_secret");
  vi.stubEnv("EMAIL_FROM", "Meterline <hello@example.com>");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://meterline.example");
  mockFetch();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("POST /api/leads", () => {
  it("stores the lead, sends the email, and reports both truthfully", async () => {
    const POST = await load();
    const res = await POST(post(VALID));
    const text = await res.text();
    expect(res.status).toBe(200);
    expect(JSON.parse(text)).toMatchObject({ ok: true, emailSent: true });
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(text).not.toMatch(/service-secret|re_secret/);

    const store = calls.find((c) =>
      c.url.includes("/rest/v1/leads?on_conflict"),
    );
    const stored = JSON.parse(String(store?.init.body));
    expect(stored).toMatchObject({
      email: "dev@example.com",
      company: "Acme",
      role: "engineer",
      spend_band: "5k_20k",
      intent: "report",
    });
    expect(typeof stored.savings_monthly_micro).toBe("string");
    expect(
      String((store?.init.headers as Record<string, string>).Prefer),
    ).toContain("merge-duplicates");

    const mail = calls.find((c) => c.url.includes("api.resend.com"));
    const mailBody = JSON.parse(String(mail?.init.body));
    expect(mailBody.to).toEqual(["dev@example.com"]);
    expect(mailBody.text).toContain("Estimated monthly savings");
    expect(mailBody.text).toContain(
      "https://meterline.example/api/unsubscribe?token=",
    );
    expect(calls.some((c) => c.init.method === "PATCH")).toBe(true); // email_sent_at
  });

  it("says so when stored but the email failed", async () => {
    emailOk = false;
    const res = await (await load())(post(VALID));
    expect(await res.json()).toMatchObject({ ok: true, emailSent: false });
    expect(calls.some((c) => c.init.method === "PATCH")).toBe(false);
  });

  it("stores without emailing when email is not configured", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    const res = await (await load())(post(VALID));
    expect(await res.json()).toMatchObject({ ok: true, emailSent: false });
    expect(calls.some((c) => c.url.includes("resend"))).toBe(false);
  });

  it("503 and no email when the database write fails", async () => {
    dbOk = false;
    const res = await (await load())(post(VALID));
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({
      ok: false,
      reason: "unavailable",
    });
    expect(calls.some((c) => c.url.includes("resend"))).toBe(false);
  });

  it("503 not_configured without Supabase, and never fakes success", async () => {
    vi.stubEnv("SUPABASE_URL", "");
    const res = await (await load())(post(VALID));
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({
      ok: false,
      reason: "not_configured",
    });
    expect(calls).toHaveLength(0);
  });

  it("429 with Retry-After when the IP quota is used up; nothing stored", async () => {
    quotaAllowed = false;
    const res = await (await load())(post(VALID));
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toMatch(/^\d+$/);
    expect(calls.some((c) => c.url.includes("on_conflict"))).toBe(false);
  });

  it("503 when the quota backend fails (fails closed)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("x", { status: 500 })),
    );
    const res = await (await load())(post(VALID));
    expect(res.status).toBe(503);
  });

  it("counts the IP quota by hashed key, never the raw IP or email", async () => {
    await (
      await load()
    )(post(VALID));
    const quotaBodies = calls
      .filter((c) => c.url.includes("consume_quota"))
      .map((c) => String(c.init.body));
    expect(quotaBodies).toHaveLength(2);
    for (const body of quotaBodies) {
      expect(body).not.toContain("7.7.7.7");
      expect(body).not.toContain("example.com");
    }
  });

  it("400 with field errors for bad email, missing consent, bad enums", async () => {
    const POST = await load();
    for (const [patch, field] of [
      [{ email: "nope" }, "email"],
      [{ email: "" }, "email"],
      [{ consent: false }, "consent"],
      [{ role: "ceo" }, "role"],
      [{ spendBand: "huge" }, "spendBand"],
      [{ company: "x".repeat(101) }, "company"],
      [{ company: "a\r\nBcc: x@y.z" }, "company"],
      [{ lines: [] }, "lines"],
      [{ intent: "spam" }, "intent"],
      [{ website: "http://bot" }, "website"],
    ] as const) {
      const res = await POST(post({ ...VALID, ...patch }));
      expect(res.status, field).toBe(400);
      const body = await res.json();
      expect(body.fieldErrors[field], field).toBeTruthy();
    }
    expect(calls).toHaveLength(0);
  });

  it("rejects non-JSON content types (cross-site form posts)", async () => {
    const res = await (
      await load()
    )(post(VALID, { "content-type": "text/plain" }));
    expect(res.status).toBe(400);
    expect(calls).toHaveLength(0);
  });

  it("upsert targets (email, intent) and never sends client-controlled token or id", async () => {
    await (
      await load()
    )(post({ ...VALID, id: "x", unsubscribe_token: "y" }));
    const store = calls.find((c) => c.url.includes("on_conflict=email,intent"));
    expect(store).toBeDefined();
    const body = JSON.parse(String(store?.init.body));
    expect(body).not.toHaveProperty("id");
    expect(body).not.toHaveProperty("unsubscribe_token");
  });

  it("treats blank optional fields as absent", async () => {
    const res = await (
      await load()
    )(post({ ...VALID, company: "", role: "", spendBand: "" }));
    expect(res.status).toBe(200);
    const store = calls.find((c) => c.url.includes("on_conflict"));
    expect(JSON.parse(String(store?.init.body))).toMatchObject({
      company: null,
      role: null,
      spend_band: null,
    });
  });

  it("400 for malformed JSON and 413 for oversized bodies", async () => {
    const POST = await load();
    expect((await POST(post("{nope"))).status).toBe(400);
    expect((await POST(post("x".repeat(60_000)))).status).toBe(413);
    expect(
      (await POST(post("{}", { "content-length": "999999" }))).status,
    ).toBe(413);
  });

  it("rejects invalid workload lines (server never trusts the client)", async () => {
    const res = await (
      await load()
    )(post({ ...VALID, lines: [{ ...LINE, requestsPerMonth: -5 }] }));
    expect(res.status).toBe(400);
  });

  it("emails a public report link and keeps private fields out of the report", async () => {
    await (
      await load()
    )(post({ ...VALID, company: "Acme Secret Co" }));
    const report = calls.find((c) => c.url.endsWith("/rest/v1/reports"));
    const reportBody = String(report?.init.body);
    expect(reportBody).not.toMatch(/dev@example|Acme|Support bot|engineer/);
    const mail = calls.find((c) => c.url.includes("api.resend.com"));
    expect(JSON.parse(String(mail?.init.body)).text).toMatch(
      /https:\/\/meterline\.example\/r\/[A-Za-z0-9_-]{22}/,
    );
    const lead = calls.find((c) => c.url.includes("on_conflict"));
    expect(JSON.parse(String(lead?.init.body)).report_id).toMatch(
      /^[A-Za-z0-9_-]{22}$/,
    );
  });

  it("still saves the lead and emails the same-browser link if the report can't be created", async () => {
    reportOk = false;
    const res = await (await load())(post(VALID));
    expect(await res.json()).toMatchObject({ ok: true, emailSent: true });
    const mail = calls.find((c) => c.url.includes("api.resend.com"));
    expect(JSON.parse(String(mail?.init.body)).text).toContain(
      "/analyze/results",
    );
    const lead = calls.find((c) => c.url.includes("on_conflict"));
    expect(JSON.parse(String(lead?.init.body)).report_id).toBeNull();
  });
});
