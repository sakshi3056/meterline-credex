import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { MODELS } from "@/lib/catalog/models";
import { MIN_TIER } from "@/lib/engine/config";
import { TASK_TYPE_IDS, TASK_TYPE_LABELS } from "@/lib/catalog/options";
import { getModelPricing, MODEL_PRICING } from "./data";
import { divRoundHalfUp, formatMicro, tokenCost, usd } from "./money";
import { resolveSheet } from "./resolve";

const readDoc = (name: string) =>
  readFileSync(path.join(process.cwd(), name), "utf8").replaceAll("\r\n", "\n");

function pricing(id: string) {
  const entry = getModelPricing(id);
  if (!entry) throw new Error(`no pricing for ${id}`);
  return entry;
}

describe("money", () => {
  it("parses decimal dollars exactly into micro-dollars", () => {
    expect(usd("8")).toBe(8_000_000n);
    expect(usd("0.0625")).toBe(62_500n);
    expect(usd("0.005")).toBe(5_000n);
    expect(() => usd("0.1234567")).toThrow();
    expect(() => usd("-1")).toThrow();
  });

  it("rounds half up, once", () => {
    expect(divRoundHalfUp(5n, 10n)).toBe(1n);
    expect(divRoundHalfUp(4n, 10n)).toBe(0n);
    expect(divRoundHalfUp(15n, 10n)).toBe(2n);
    // 3 tokens at $0.50 per 1M = 1.5 micro-dollars -> 2
    expect(tokenCost(3n, usd("0.5"))).toBe(2n);
  });

  it("formats micro-dollars exactly", () => {
    expect(formatMicro(8_000_000n)).toBe("8.00");
    expect(formatMicro(62_500n)).toBe("0.0625");
    expect(formatMicro(100_000n)).toBe("0.10");
  });
});

describe("pricing catalog integrity", () => {
  it("has an entry for every catalog model and nothing else", () => {
    const ids = MODELS.map((m) => m.id).sort();
    expect(MODEL_PRICING.map((p) => p.modelId).sort()).toEqual(ids);
  });

  it("never leaves a model without any price window unless it is unverified", () => {
    for (const entry of MODEL_PRICING) {
      if (entry.windows.length === 0) expect(entry.status).toBe("unverified");
    }
    expect(pricing("together-llama-3.3-70b").windows).toEqual([]);
    // Gemini 3.7 Flash has a dated price schedule but unconfirmed availability.
    expect(pricing("gemini-3.7-flash").status).toBe("unverified");
    expect(pricing("gemini-3.7-flash").windows.length).toBe(2);
  });

  it("does not assume batch for Mistral, whose pricing page lists no batch values", () => {
    for (const id of [
      "mistral-large-4",
      "mistral-small-2603",
      "ministral-3b-2512",
    ]) {
      expect(pricing(id).windows[0]!.sheets[0]!.batch).toBeNull();
    }
  });

  it("cites an official https source and a check date for every model", () => {
    for (const entry of MODEL_PRICING) {
      expect(entry.sources.length).toBeGreaterThan(0);
      for (const source of entry.sources) {
        expect(source.url.startsWith("https://")).toBe(true);
        expect(source.checkedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      }
    }
  });

  it("has no overlapping price windows and ordered price tiers", () => {
    for (const entry of MODEL_PRICING) {
      const windows = [...entry.windows].sort((a, b) =>
        (a.effectiveFrom ?? "0000-00-00").localeCompare(
          b.effectiveFrom ?? "0000-00-00",
        ),
      );
      windows.forEach((window, index) => {
        const next = windows[index + 1];
        if (next) {
          expect(window.effectiveUntil).not.toBeNull();
          expect(window.effectiveUntil! < (next.effectiveFrom ?? "")).toBe(
            true,
          );
        }
        const bounds = window.sheets.map((s) => s.maxPromptTokens);
        const finite = bounds.filter((b): b is number => b !== null);
        expect([...finite].sort((a, b) => a - b)).toEqual(finite);
        if (bounds.includes(null)) {
          expect(bounds.at(-1)).toBeNull();
        }
      });
    }
  });

  it("derives Anthropic batch cache prices from the documented multipliers", () => {
    for (const id of [
      "claude-fable-5-2",
      "claude-opus-5-5",
      "claude-sonnet-5-5",
      "claude-haiku-5-5",
    ]) {
      for (const sheet of pricing(id).windows[0]!.sheets) {
        const std = sheet.standard;
        const batch = sheet.batch!;
        // batch read = batch input x (standard read / standard input)
        expect(batch.cacheRead).toBe(
          (batch.input * std.cacheRead!) / std.input,
        );
        expect(batch.input * 2n).toBe(std.input);
        expect(batch.output * 2n).toBe(std.output);
        // 5-minute write is 1.25x input in both tiers
        expect((std.cacheWrite as bigint) * 4n).toBe(std.input * 5n);
        expect((batch.cacheWrite as bigint) * 4n).toBe(batch.input * 5n);
      }
    }
  });

  it("keeps OpenAI cache-write at 1.25x input and batch at half", () => {
    for (const id of ["gpt-6.3-astra", "gpt-6.2-sol", "gpt-6-luna"]) {
      const sheet = pricing(id).windows[0]!.sheets[0]!;
      expect((sheet.standard.cacheWrite as bigint) * 4n).toBe(
        sheet.standard.input * 5n,
      );
      expect(sheet.batch!.input * 2n).toBe(sheet.standard.input);
      expect(sheet.batch!.output * 2n).toBe(sheet.standard.output);
    }
  });
});

describe("price selection by date and prompt size", () => {
  const flash = pricing("gemini-3.7-flash");
  const inputAt = (date: string) => {
    const resolved = resolveSheet(flash, date, 1_000);
    if (!resolved.ok) throw new Error(resolved.reason);
    return resolved.sheet.standard;
  };

  it("uses introductory Gemini 3.7 Flash prices through 2026-12-31", () => {
    for (const date of ["2026-12-16", "2026-12-30", "2026-12-31"]) {
      expect(inputAt(date).input).toBe(usd("0.75"));
      expect(inputAt(date).output).toBe(usd("3.75"));
    }
  });

  it("switches to the new prices on 2027-01-01, not a day earlier or later", () => {
    for (const date of ["2027-01-01", "2027-01-02", "2027-06-30"]) {
      expect(inputAt(date).input).toBe(usd("1.50"));
      expect(inputAt(date).output).toBe(usd("7.50"));
    }
    expect(inputAt("2026-12-31").input).not.toBe(inputAt("2027-01-01").input);
  });

  it("rejects malformed pricing dates", () => {
    expect(() => resolveSheet(flash, "2027-1-1", 1_000)).toThrow();
    expect(() => resolveSheet(flash, "01/01/2027", 1_000)).toThrow();
  });

  it("switches Haiku and Gemini Pro tiers exactly at their prompt-size limits", () => {
    const haiku = pricing("claude-haiku-5-5");
    const at = (n: number) => {
      const r = resolveSheet(haiku, "2026-12-16", n);
      if (!r.ok) throw new Error(r.reason);
      return r.sheet.standard.input;
    };
    expect(at(100_000)).toBe(usd("0.10"));
    expect(at(100_001)).toBe(usd("0.50"));
    const pro = pricing("gemini-3.1-pro-preview");
    const proAt = (n: number) => {
      const r = resolveSheet(pro, "2026-12-16", n);
      if (!r.ok) throw new Error(r.reason);
      return r.sheet.standard.input;
    };
    expect(proAt(200_000)).toBe(usd("2"));
    expect(proAt(200_001)).toBe(usd("4"));
  });

  it("applies Groq's stated context limits", () => {
    for (const id of ["groq-gpt-oss-120b", "groq-gpt-oss-20b"]) {
      expect(resolveSheet(pricing(id), "2026-12-16", 131_072).ok).toBe(true);
      expect(resolveSheet(pricing(id), "2026-12-16", 131_073).ok).toBe(false);
    }
  });

  it("never prices a prompt beyond the published tiers or an unverified model", () => {
    expect(resolveSheet(pricing("gpt-6.2-sol"), "2026-12-16", 272_001)).toEqual(
      { ok: false, reason: "prompt_exceeds_published_tiers" },
    );
    expect(
      resolveSheet(pricing("together-llama-3.3-70b"), "2026-12-16", 100),
    ).toEqual({ ok: false, reason: "no_official_price" });
  });
});

describe("documentation stays in sync with the pricing data", () => {
  const sources = readDoc("PRICING_SOURCES.md");

  it("lists every priced model's input/output price and every source URL", () => {
    for (const entry of MODEL_PRICING) {
      const model = MODELS.find((m) => m.id === entry.modelId)!;
      expect(sources).toContain(model.name);
      for (const window of entry.windows) {
        for (const sheet of window.sheets) {
          const line = `input $${formatMicro(sheet.standard.input)} / output $${formatMicro(sheet.standard.output)} per 1M tokens`;
          expect(sources, `${model.name}: ${line}`).toContain(line);
        }
      }
      for (const source of entry.sources) {
        expect(sources).toContain(source.url);
        expect(sources).toContain(`checked ${source.checkedAt}`);
      }
    }
  });

  it("keeps the Meterline discount out of the provider price tables", () => {
    expect(sources).toContain("assumed commercial offer");
    expect(sources).not.toMatch(/Meterline[^\n]*\$/);
  });

  it("documents the same minimum tiers the engine uses", () => {
    const tiers = readDoc("MODEL_TIERS.md");
    const rows = tiers
      .split("\n")
      .filter((row) => row.startsWith("|"))
      .map((row) =>
        row
          .split("|")
          .slice(1, -1)
          .map((cell) => cell.trim()),
      );
    for (const task of TASK_TYPE_IDS) {
      const row = rows.find(
        (cells) =>
          cells[0] === TASK_TYPE_LABELS[task] &&
          ["flagship", "mid", "small"].includes(cells[1] ?? ""),
      );
      expect(row, task).toBeDefined();
      expect(row!.slice(1)).toEqual([
        MIN_TIER[task].must_stay_frontier,
        MIN_TIER[task].good_enough,
        MIN_TIER[task].cheapest_that_works,
      ]);
    }
    for (const model of MODELS) {
      expect(tiers).toContain(model.name);
    }
  });
});
