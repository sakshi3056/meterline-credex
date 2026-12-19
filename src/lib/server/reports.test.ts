import { afterEach, describe, expect, it, vi } from "vitest";
import { isReportId, isReportSnapshot } from "@/lib/schemas/report";
import type { WorkloadLine } from "@/lib/schemas/workload";
import {
  buildSnapshot,
  getReport,
  insertReport,
  newReportId,
  sanitizeLines,
} from "./reports";

const LINE: WorkloadLine = {
  id: "private-client-id",
  label: "ACME Corp support bot",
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
const UNPRICED: WorkloadLine = {
  ...LINE,
  provider: "open_weight",
  modelId: "together-llama-3.3-70b",
};

afterEach(() => vi.unstubAllEnvs());
function env() {
  vi.stubEnv("SUPABASE_URL", "https://p.supabase.co");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "svc");
}

describe("report ids", () => {
  it("are 22-char base64url with 128 bits of randomness (no collisions)", () => {
    const ids = new Set(Array.from({ length: 5_000 }, newReportId));
    expect(ids.size).toBe(5_000);
    for (const id of ids) expect(isReportId(id)).toBe(true);
  });
  it("validator rejects wrong length, characters, types and injection attempts", () => {
    for (const bad of [
      "",
      "short",
      "A".repeat(21),
      "A".repeat(23),
      "A".repeat(21) + "=",
      "A".repeat(21) + "/",
      "x' or 1=1--aaaaaaaaaaaa",
      "../../etc/passwdxxxxx",
      5,
      null,
      undefined,
      "A".repeat(21) + "\n",
    ]) {
      expect(isReportId(bad), String(bad)).toBe(false);
    }
    expect(isReportId("A".repeat(22))).toBe(true);
    expect(isReportId("a-_Z0".repeat(4) + "ab")).toBe(true);
  });
});

describe("sanitizeLines / buildSnapshot", () => {
  it("replaces labels and ids and leaves model, volumes and settings", () => {
    const [safe] = sanitizeLines([LINE]);
    expect(safe).toMatchObject({
      id: "line-1",
      label: "Workload 1",
      modelId: LINE.modelId,
      requestsPerMonth: 400_000,
    });
  });
  it("never lets a user label or id reach the stored snapshot", () => {
    const built = buildSnapshot([LINE], "2026-12-17");
    expect(built.ok).toBe(true);
    const json = JSON.stringify(built.ok ? built.snapshot : null);
    expect(json).not.toMatch(/ACME|private-client-id/);
    expect(json).toContain("Workload 1");
    if (built.ok) expect(isReportSnapshot(built.snapshot)).toBe(true);
  });
  it("snapshot is plain JSON (no bigint) so it can be stored", () => {
    const built = buildSnapshot([LINE], "2026-12-17");
    expect(() => JSON.stringify(built.ok && built.snapshot)).not.toThrow();
  });
  it("refuses to publish a report with nothing priced", () => {
    expect(buildSnapshot([UNPRICED], "2026-12-17")).toEqual({
      ok: false,
      reason: "not_priced",
    });
  });
});

describe("insertReport / getReport", () => {
  it("inserts only id, snapshot and as_of", async () => {
    env();
    const f = vi.fn(async () => new Response(null, { status: 201 }));
    const built = buildSnapshot([LINE], "2026-12-17");
    if (!built.ok) throw new Error("setup");
    const id = await insertReport(
      built.snapshot,
      "2026-12-17",
      f as unknown as typeof fetch,
    );
    const body = JSON.parse(
      String((f.mock.calls[0] as unknown as [string, RequestInit])[1].body),
    );
    expect(Object.keys(body).sort()).toEqual(["as_of", "id", "snapshot"]);
    expect(body.id).toBe(id);
  });
  it("returns found for a stored snapshot and queries by exact id only", async () => {
    env();
    const built = buildSnapshot([LINE], "2026-12-17");
    if (!built.ok) throw new Error("setup");
    const id = newReportId();
    const f = vi.fn(async () =>
      Response.json([
        { snapshot: built.snapshot, created_at: "2026-12-17T00:00:00Z" },
      ]),
    );
    const r = await getReport(id, f as unknown as typeof fetch);
    expect(r.status).toBe("found");
    expect((f.mock.calls[0] as unknown as [string])[0]).toContain(
      `reports?id=eq.${id}&select=snapshot,created_at`,
    );
  });
  it("not_found for no row or a malformed stored snapshot", async () => {
    env();
    const id = newReportId();
    expect(
      (await getReport(id, (async () => Response.json([])) as typeof fetch))
        .status,
    ).toBe("not_found");
    expect(
      (
        await getReport(id, (async () =>
          Response.json([{ snapshot: { version: 2 } }])) as typeof fetch)
      ).status,
    ).toBe("not_found");
    expect(
      (
        await getReport(id, (async () =>
          Response.json([{ snapshot: null }])) as typeof fetch)
      ).status,
    ).toBe("not_found");
  });
  it("invalid ids never reach the database", async () => {
    env();
    const f = vi.fn();
    for (const bad of ["short", "x' or 1=1--", "id=neq.x&select=*", "../x"]) {
      expect((await getReport(bad, f as unknown as typeof fetch)).status).toBe(
        "not_found",
      );
    }
    expect(f).not.toHaveBeenCalled();
  });
  it("unavailable (not not_found) when the database fails or is unconfigured", async () => {
    env();
    const id = newReportId();
    expect(
      (
        await getReport(
          id,
          (async () => new Response("x", { status: 500 })) as typeof fetch,
        )
      ).status,
    ).toBe("unavailable");
    expect(
      (
        await getReport(id, (async () => {
          throw new Error("net");
        }) as typeof fetch)
      ).status,
    ).toBe("unavailable");
    vi.stubEnv("SUPABASE_URL", "");
    expect((await getReport(id)).status).toBe("unavailable");
  });
});
