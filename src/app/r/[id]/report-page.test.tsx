import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReportLookup } from "@/lib/server/reports";
import { buildSnapshot } from "@/lib/server/reports";

const lookup = vi.fn<(id: string) => Promise<ReportLookup>>();
vi.mock("@/lib/server/reports", async (orig) => ({
  ...(await orig<typeof import("@/lib/server/reports")>()),
  getReport: (id: string) => lookup(id),
}));

const ID = "A".repeat(22);
const params = Promise.resolve({ id: ID });
const built = buildSnapshot(
  [
    {
      id: "x",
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
    },
  ],
  "2026-12-17",
);
if (!built.ok) throw new Error("setup");
const found: ReportLookup = {
  status: "found",
  snapshot: built.snapshot,
  createdAt: "2026-12-17T00:00:00Z",
};

beforeEach(() => lookup.mockReset());

describe("report page", () => {
  it("renders models, token volumes, savings and recommendations for anyone", async () => {
    lookup.mockResolvedValue(found);
    const { default: Page } = await import("./page");
    const html = renderToStaticMarkup(await Page({ params }));
    for (const text of [
      "Estimated LLM cost savings",
      "GPT-6.3 Astra",
      "60M",
      "Recommendation:",
      "Assumptions behind this estimate",
      "Estimate my savings",
      "Workload 1",
    ]) {
      expect(html).toContain(text);
    }
    expect(html).toContain(built.snapshot.dashboard.headline.monthlySavings);
    expect(html).not.toMatch(/ACME|@|company|service_role|SUPABASE/i);
    expect(html).not.toContain("<form");
  });
  it("shows no lead form, share button, or editing controls", async () => {
    lookup.mockResolvedValue(found);
    const { default: Page } = await import("./page");
    const html = renderToStaticMarkup(await Page({ params }));
    expect(html).not.toMatch(/Work email|Create public link|Email my estimate/);
  });
  it("missing report triggers notFound()", async () => {
    lookup.mockResolvedValue({ status: "not_found" });
    const { default: Page } = await import("./page");
    await expect(Page({ params })).rejects.toMatchObject({
      digest: expect.stringContaining("404"),
    });
  });
  it("storage outage shows a retry message, not a 404", async () => {
    lookup.mockResolvedValue({ status: "unavailable" });
    const { default: Page } = await import("./page");
    const html = renderToStaticMarkup(await Page({ params }));
    expect(html).toContain("can&#x27;t be loaded right now");
  });
});

describe("report metadata", () => {
  it("has OG + Twitter summary_large_image tags with the savings figure, noindex and no-referrer", async () => {
    lookup.mockResolvedValue(found);
    const { generateMetadata } = await import("./page");
    const m = await generateMetadata({ params });
    const h = built.snapshot.dashboard.headline;
    expect(m.title).toContain(h.monthlySavings);
    expect(m.openGraph?.title).toContain(h.monthlySavings);
    expect((m.twitter as { card?: string }).card).toBe("summary_large_image");
    expect(m.description).toContain(h.savingsPct);
    expect(m.robots).toMatchObject({ index: false, follow: false });
    expect(m.referrer).toBe("no-referrer");
    expect(JSON.stringify(m)).not.toMatch(/ACME|@/);
  });
  it("is generic and noindex for missing or unavailable reports", async () => {
    for (const status of ["not_found", "unavailable"] as const) {
      lookup.mockResolvedValue({ status });
      const { generateMetadata } = await import("./page");
      const m = await generateMetadata({ params });
      expect(m.title).toBe("Report unavailable");
      expect(m.robots).toMatchObject({ index: false });
      expect(m.openGraph).toBeUndefined();
    }
  });
});

describe("report images", () => {
  it("OG and Twitter images are 1200x630 PNGs for found and missing reports", async () => {
    const og = await import("./opengraph-image");
    const tw = await import("./twitter-image");
    expect(og.size).toEqual({ width: 1200, height: 630 });
    expect(tw.size).toEqual(og.size);
    expect(og.contentType).toBe("image/png");
    for (const l of [
      found,
      { status: "not_found" } as ReportLookup,
      { status: "unavailable" } as ReportLookup,
    ]) {
      lookup.mockResolvedValue(l);
      const res = await og.default({ params });
      expect(res.status).toBe(200);
      expect(res.headers.get("content-type")).toBe("image/png");
      expect((await res.arrayBuffer()).byteLength).toBeGreaterThan(1000);
    }
    lookup.mockResolvedValue(found);
    expect((await tw.default({ params })).status).toBe(200);
  });
});
