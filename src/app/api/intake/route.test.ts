import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { completion, extraction } from "@/test/fixtures";

type Post = (request: Request) => Promise<Response>;

/** Fresh module instance per test so rate-limit and daily-cap state never leak. */
async function loadRoute(): Promise<Post> {
  vi.resetModules();
  return (await import("./route")).POST;
}

function post(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request("http://localhost/api/intake", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": "9.9.9.9",
      ...headers,
    },
  });
}

const VALID = {
  description: "Support bot, 40k chats a month on a flagship model.",
};

beforeEach(() => {
  vi.stubEnv("OPENAI_API_KEY", "sk-test-key");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => completion(extraction())),
  );
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("POST /api/intake", () => {
  it("returns validated lines on success, uncached, with no key in the body", async () => {
    const POST = await loadRoute();
    const response = await POST(post(VALID));
    const text = await response.text();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(JSON.parse(text)).toMatchObject({ ok: true });
    expect(text).not.toContain("sk-test-key");
  });

  it("400 for malformed JSON, missing and too-short descriptions", async () => {
    const POST = await loadRoute();
    for (const body of [
      "{nope",
      {},
      { description: "tiny" },
      { description: 5 },
    ]) {
      const response = await POST(post(body));
      expect(response.status).toBe(400);
      expect(await response.json()).toMatchObject({
        ok: false,
        reason: "invalid_request",
      });
    }
    expect(fetch).not.toHaveBeenCalled();
  });

  it("413 for oversized bodies, by declared length and by actual size", async () => {
    const POST = await loadRoute();
    const declared = await POST(post(VALID, { "content-length": "999999" }));
    expect(declared.status).toBe(413);
    const actual = await POST(post({ description: "x".repeat(20_000) }));
    expect(actual.status).toBe(413);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("rejects a description over the 2,000 character limit", async () => {
    const POST = await loadRoute();
    const response = await POST(post({ description: "x".repeat(2_001) }));
    expect(response.status).toBe(400);
  });

  it("503 not_configured without a key, and spends nothing", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    const POST = await loadRoute();
    const response = await POST(post(VALID));
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ reason: "not_configured" });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("429 with Retry-After after 10 calls from one IP; other IPs unaffected", async () => {
    const POST = await loadRoute();
    for (let i = 0; i < 10; i += 1)
      expect((await POST(post(VALID))).status).toBe(200);
    const blocked = await POST(post(VALID));
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(await blocked.json()).toMatchObject({ reason: "rate_limited" });
    expect(
      (await POST(post(VALID, { "x-forwarded-for": "8.8.8.8" }))).status,
    ).toBe(200);
    expect(fetch).toHaveBeenCalledTimes(11);
  });

  it("503 daily_cap once the global cap is used up", async () => {
    vi.stubEnv("INTAKE_DAILY_CALL_CAP", "2");
    const POST = await loadRoute();
    expect(
      (await POST(post(VALID, { "x-forwarded-for": "1.1.1.1" }))).status,
    ).toBe(200);
    expect(
      (await POST(post(VALID, { "x-forwarded-for": "2.2.2.2" }))).status,
    ).toBe(200);
    const capped = await POST(post(VALID, { "x-forwarded-for": "3.3.3.3" }));
    expect(capped.status).toBe(503);
    expect(await capped.json()).toMatchObject({ reason: "daily_cap" });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("a blank INTAKE_DAILY_CALL_CAP means the default, not zero", async () => {
    vi.stubEnv("INTAKE_DAILY_CALL_CAP", "");
    const POST = await loadRoute();
    expect((await POST(post(VALID))).status).toBe(200);
  });

  it("maps upstream failures to 5xx with a fallback message", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("err", { status: 500 })),
    );
    const POST = await loadRoute();
    const response = await POST(post(VALID));
    expect(response.status).toBe(502);
    const body = await response.json();
    expect(body).toMatchObject({ ok: false, reason: "upstream_error" });
    expect(body.message).toMatch(/manually/i);
  });

  it("422 when no workload is found", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => completion(extraction({ lines: [] }))),
    );
    const POST = await loadRoute();
    const response = await POST(
      post({ description: "What is the capital of France?" }),
    );
    expect(response.status).toBe(422);
  });
});

describe("POST /api/intake spend cap (separate from rate limits)", () => {
  it("stops calling the LLM once the daily dollar budget is reserved, across many IPs", async () => {
    vi.stubEnv("LLM_DAILY_BUDGET_USD", "0.005"); // 5,000 micro-dollars
    const POST = await loadRoute();
    const fetchMock = vi.fn(async () => completion(extraction()));
    vi.stubGlobal("fetch", fetchMock);
    const statuses: number[] = [];
    for (let i = 0; i < 12; i++) {
      // A fresh IP each time, so per-IP rate limits never trigger.
      const res = await POST(post(VALID, { "x-forwarded-for": `10.0.0.${i}` }));
      statuses.push(res.status);
    }
    expect(statuses).toContain(503);
    const ok = statuses.filter((s) => s === 200).length;
    expect(ok).toBeGreaterThan(0);
    expect(ok).toBeLessThan(12);
    expect(fetchMock).toHaveBeenCalledTimes(ok);
    const capped = await POST(post(VALID, { "x-forwarded-for": "10.9.9.9" }));
    expect(await capped.json()).toMatchObject({ reason: "daily_cap" });
  });

  it("never exceeds $5 even if the environment asks for more", async () => {
    vi.stubEnv("LLM_DAILY_BUDGET_USD", "1000");
    const { dailyBudgetMicro } = await import("@/lib/server/spend");
    expect(dailyBudgetMicro()).toBe(5_000_000);
  });

  it("fails closed in production without a durable store: no LLM call", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("SUPABASE_URL", "");
    const POST = await loadRoute();
    const fetchMock = vi.fn(async () => completion(extraction()));
    vi.stubGlobal("fetch", fetchMock);
    const res = await POST(post(VALID));
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ reason: "unavailable" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fails closed when the quota backend errors: no LLM call", async () => {
    vi.stubEnv("SUPABASE_URL", "https://p.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "svc");
    const POST = await loadRoute();
    const fetchMock = vi.fn(
      async (url: string) => new Response(url, { status: 500 }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const res = await POST(post(VALID));
    expect(res.status).toBe(503);
    expect(
      fetchMock.mock.calls.every(([u]) => String(u).includes("supabase")),
    ).toBe(true);
  });

  it("rejects non-JSON content types", async () => {
    const POST = await loadRoute();
    const res = await POST(post(VALID, { "content-type": "text/plain" }));
    expect(res.status).toBe(400);
  });
});
