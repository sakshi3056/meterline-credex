import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const doc = readFileSync("LANDING_COPY.md", "utf8");
const hero = readFileSync("src/components/landing/hero.tsx", "utf8");
const faq = readFileSync("src/components/landing/faq.tsx", "utf8");
const words = (s: string) => s.trim().split(/\s+/).length;

const HEADLINE = "Find out what your LLM bill should really cost.";
const SUBHEAD =
  "Describe your workload in plain English. Get a defensible, line-by-line breakdown of cheaper models, caching, batching and routing savings in seconds.";

describe("LANDING_COPY.md", () => {
  it("hero copy is in the page, in the doc, and within the word limits", () => {
    expect(doc).toContain(HEADLINE);
    expect(doc).toContain(SUBHEAD);
    expect(hero.replace(/\s+/g, " ")).toContain(HEADLINE);
    expect(words(HEADLINE)).toBeLessThanOrEqual(10);
    expect(words(SUBHEAD)).toBeLessThanOrEqual(25);
  });
  it("has the primary CTA and a social proof block labelled as mocked", () => {
    expect(doc).toContain("Analyze my workload");
    expect(doc).toMatch(/MOCKED\. Placeholder, not real data/);
  });
  it("FAQ in the doc equals the FAQ in the page (5 questions, incl. data and accuracy)", () => {
    const questions = [...faq.matchAll(/question: "(.*?)"/g)].map((m) => m[1]!);
    expect(questions).toHaveLength(5);
    for (const q of questions) expect(doc).toContain(`### ${q}`);
    expect(questions).toContain("Is my data stored?");
    expect(questions).toContain("How accurate is this?");
    const answers = [...faq.matchAll(/answer:\s*"(.*?)",/gs)].map((m) => m[1]!);
    for (const a of answers) expect(doc).toContain(a);
  });
});
