import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const LINE = {
  id: "client-id",
  label: "ACME Corp bot",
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
interface Call {
  url: string;
  init: RequestInit;
}
let calls: Call[];
let quota: boolean;
let dbOk: boolean;

beforeEach(() => {
  calls = [];
  quota = true;
  dbOk = true;
  vi.stubEnv("SUPABASE_URL", "https://proj.supabase.co");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-secret");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://meterline.example");
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      if (url.includes("consume_quota")) return Response.json(quota);
      return dbOk
        ? new Response(null, { status: 201 })
        : new Response("x", { status: 500 });
    }),
  );
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function post(
  body: unknown,
  headers: Record<string, string> = {},
): Promise<Response> {
  vi.resetModules();
  const { POST } = await import("./route");
  return POST(
    new Request("http://localhost/api/reports", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "5.5.5.5",
        ...headers,
      },
    }),
  );
}

describe("POST /api/reports", () => {
  it("creates an unguessable public URL and stores only public-safe data", async () => {
    const res = await post({
      lines: [LINE],
      email: "dev@example.com",
      company: "Acme",
    });
    const text = await res.text();
    const body = JSON.parse(text);
    expect(res.status).toBe(200);
    expect(body.id).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(body.url).toBe(`https://meterline.example/r/${body.id}`);
    expect(text).not.toMatch(/service-secret/);
    const insert = calls.find((c) => c.url.endsWith("/rest/v1/reports"));
    const stored = String(insert?.init.body);
    expect(stored).not.toMatch(/dev@example|Acme|ACME|client-id/);
    expect(JSON.parse(stored).id).toBe(body.id);
  });
  it("ids differ between reports of identical input", async () => {
    const a = await (await post({ lines: [LINE] })).json();
    const b = await (await post({ lines: [LINE] })).json();
    expect(a.id).not.toBe(b.id);
  });
  it("400 for non-JSON content type, malformed JSON, bad lines; 413 for big bodies", async () => {
    expect(
      (await post({ lines: [LINE] }, { "content-type": "text/plain" })).status,
    ).toBe(400);
    expect((await post("{nope")).status).toBe(400);
    expect((await post({ lines: [] })).status).toBe(400);
    expect(
      (await post({ lines: [{ ...LINE, requestsPerMonth: -1 }] })).status,
    ).toBe(400);
    expect((await post("x".repeat(60_000))).status).toBe(413);
    expect(calls.some((c) => c.url.endsWith("/reports"))).toBe(false);
  });
  it("422 when nothing can be priced (nothing published)", async () => {
    const res = await post({
      lines: [
        { ...LINE, provider: "open_weight", modelId: "together-llama-3.3-70b" },
      ],
    });
    expect(res.status).toBe(422);
    expect(await res.json()).toMatchObject({ reason: "not_priced" });
    expect(calls.some((c) => c.url.endsWith("/reports"))).toBe(false);
  });
  it("429 with Retry-After when rate limited", async () => {
    quota = false;
    const res = await post({ lines: [LINE] });
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toMatch(/^\d+$/);
  });
  it("503 and no URL when storage fails or is not configured", async () => {
    dbOk = false;
    const failed = await post({ lines: [LINE] });
    expect(failed.status).toBe(503);
    expect(await failed.json()).not.toHaveProperty("url");
    vi.stubEnv("SUPABASE_URL", "");
    const none = await post({ lines: [LINE] });
    expect(none.status).toBe(503);
    expect(await none.json()).toMatchObject({ reason: "not_configured" });
  });
});
