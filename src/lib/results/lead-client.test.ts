import { afterEach, describe, expect, it, vi } from "vitest";
import {
  submitLead,
  validateLeadValues,
  type LeadFormValues,
} from "./lead-client";

const ok: LeadFormValues = {
  email: "a@b.co",
  company: "",
  role: "",
  spendBand: "",
  wantsCall: false,
  consent: true,
};
afterEach(() => vi.unstubAllGlobals());

describe("validateLeadValues", () => {
  it("accepts a minimal valid form", () =>
    expect(validateLeadValues(ok)).toEqual({}));
  it("flags email, consent and long company", () => {
    const e = validateLeadValues({
      ...ok,
      email: "bad",
      consent: false,
      company: "x".repeat(101),
    });
    expect(Object.keys(e).sort()).toEqual(["company", "consent", "email"]);
    expect(validateLeadValues({ ...ok, email: "  " }).email).toBe(
      "Enter your email",
    );
  });
});

describe("submitLead", () => {
  it("reports a network failure as not saved", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("offline");
      }),
    );
    const r = await submitLead(ok, "report", [], "");
    expect(r).toMatchObject({ ok: false, reason: "unavailable" });
    expect(r.message).toMatch(/Nothing was saved/);
  });
  it("never reports success for an unrecognised response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ ok: true })),
    );
    expect((await submitLead(ok, "report", [], "")).ok).toBe(false);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("<html>", { status: 502 })),
    );
    expect((await submitLead(ok, "report", [], "")).ok).toBe(false);
  });
  it("passes through a confirmed save and sends the honeypot value", async () => {
    const f = vi.fn(async () =>
      Response.json({ ok: true, emailSent: true, message: "Saved" }),
    );
    vi.stubGlobal("fetch", f);
    expect(await submitLead(ok, "price_alert", [], "bot")).toMatchObject({
      ok: true,
      emailSent: true,
    });
    const body = JSON.parse(
      String((f.mock.calls[0] as unknown as [string, RequestInit])[1].body),
    );
    expect(body).toMatchObject({ intent: "price_alert", website: "bot" });
  });
});
