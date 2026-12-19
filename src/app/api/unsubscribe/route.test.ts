import { afterEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "./route";

const TOKEN = "11111111-2222-3333-4444-555555555555";
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function form(token: string): Request {
  const body = new URLSearchParams({ token });
  return new Request("http://x/api/unsubscribe", { method: "POST", body });
}

describe("/api/unsubscribe", () => {
  it("GET only renders a confirmation form and changes nothing", async () => {
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    const res = await GET(
      new Request(`http://x/api/unsubscribe?token=${TOKEN}`),
    );
    expect(res.status).toBe(200);
    expect(await res.text()).toContain("Confirm unsubscribe");
    expect(f).not.toHaveBeenCalled();
  });
  it("rejects malformed tokens (no query injection)", async () => {
    expect(
      (await GET(new Request("http://x/api/unsubscribe?token=a&id=eq.1")))
        .status,
    ).toBe(400);
    expect((await POST(form("1) or (1=1"))).status).toBe(400);
  });
  it("POST marks the lead unsubscribed", async () => {
    vi.stubEnv("SUPABASE_URL", "https://p.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "svc");
    const f = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", f);
    const res = await POST(form(TOKEN));
    expect(res.status).toBe(200);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain(`unsubscribe_token=eq.${TOKEN}`);
    expect(JSON.parse(String(init.body))).toHaveProperty("unsubscribed_at");
  });
  it("does not claim success when the database fails or is missing", async () => {
    vi.stubEnv("SUPABASE_URL", "https://p.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "svc");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("x", { status: 500 })),
    );
    expect((await POST(form(TOKEN))).status).toBe(503);
    vi.stubEnv("SUPABASE_URL", "");
    expect((await POST(form(TOKEN))).status).toBe(503);
  });
});
