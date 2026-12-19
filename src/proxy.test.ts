import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReportLookup } from "@/lib/server/reports";

const getReport = vi.fn<(id: string) => Promise<ReportLookup>>();
vi.mock("@/lib/server/reports", () => ({
  getReport: (id: string) => getReport(id),
}));
import { config, proxy } from "./proxy";

const ID = "A".repeat(22);
const run = (path: string) => proxy(new NextRequest(`http://localhost${path}`));
beforeEach(() => getReport.mockReset());

describe("proxy (HTTP status for /r)", () => {
  it("passes existing reports through for the page and both images", async () => {
    getReport.mockResolvedValue({
      status: "found",
      snapshot: {} as never,
      createdAt: "",
    });
    for (const p of [
      `/r/${ID}`,
      `/r/${ID}/opengraph-image`,
      `/r/${ID}/twitter-image`,
    ]) {
      expect((await run(p)).status, p).toBe(200);
    }
  });
  it("404 with noindex for malformed ids, without touching storage", async () => {
    for (const p of ["/r/short", `/r/${ID}x`, "/r/%27%20or%201=1--", "/r/"]) {
      const res = await run(p);
      expect(res.status, p).toBe(404);
      expect(res.headers.get("x-robots-tag")).toBe("noindex");
    }
    expect(getReport).not.toHaveBeenCalled();
  });
  it("404 for a well-formed id with no report", async () => {
    getReport.mockResolvedValue({ status: "not_found" });
    for (const p of [`/r/${ID}`, `/r/${ID}/opengraph-image`]) {
      const res = await run(p);
      expect(res.status, p).toBe(404);
      expect(await res.text()).toContain("Report not found");
    }
  });
  it("503 with Retry-After on a storage outage, never 404", async () => {
    getReport.mockResolvedValue({ status: "unavailable" });
    const res = await run(`/r/${ID}`);
    expect(res.status).toBe(503);
    expect(res.headers.get("retry-after")).toBe("30");
    expect(res.headers.get("cache-control")).toBe("no-store");
  });
  it("only applies to /r", () => expect(config.matcher).toBe("/r/:path*"));
});
