import { afterEach, describe, expect, it, vi } from "vitest";
import { createShareLink } from "./share-client";

afterEach(() => vi.unstubAllGlobals());
const ID = "A".repeat(22);

describe("createShareLink", () => {
  it("returns the server's URL on confirmed success and sends only the lines", async () => {
    const f = vi.fn(async () =>
      Response.json({ ok: true, id: ID, url: `https://x/r/${ID}` }),
    );
    vi.stubGlobal("fetch", f);
    expect(await createShareLink([])).toMatchObject({ ok: true, id: ID });
    const body = JSON.parse(
      String((f.mock.calls[0] as unknown as [string, RequestInit])[1].body),
    );
    expect(Object.keys(body)).toEqual(["lines"]);
  });
  it("never reports success for a malformed id, bad shape, non-JSON or network error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ ok: true, id: "short", url: "u" })),
    );
    expect((await createShareLink([])).ok).toBe(false);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ ok: true })),
    );
    expect((await createShareLink([])).ok).toBe(false);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("<html>", { status: 502 })),
    );
    expect((await createShareLink([])).ok).toBe(false);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("offline");
      }),
    );
    const r = await createShareLink([]);
    expect(r.ok).toBe(false);
    expect(r.ok ? "" : r.message).toMatch(/Nothing was published/);
  });
  it("passes through server failures", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json(
          { ok: false, reason: "rate_limited", message: "Too many" },
          { status: 429 },
        ),
      ),
    );
    expect(await createShareLink([])).toMatchObject({
      ok: false,
      reason: "rate_limited",
    });
  });
});
