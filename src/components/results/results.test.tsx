import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { makeConfig } from "@/lib/engine/config";
import { runEngine } from "@/lib/engine/engine";
import type { WorkloadLine } from "@/lib/schemas/workload";
import { buildDashboard } from "@/lib/results/view-model";
import { AlertsCta } from "./alerts-cta";
import { AssumptionsPanel } from "./assumptions-panel";
import { HeadlineCards } from "./headline-cards";
import { SharePanel } from "./share-panel";
import { LeadForm } from "./lead-form";
import { LeverChart } from "./lever-chart";
import { PublicReport } from "./public-report";
import { LineBreakdown } from "./line-breakdown";
import { MeterlineCallout } from "./meterline-callout";
import { ResultsDashboard } from "./results-dashboard";

const lines: WorkloadLine[] = [
  {
    id: "a",
    label: "Support bot",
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
];
const result = runEngine(lines, makeConfig("2026-12-16"));
const d = buildDashboard(result, lines);

describe("results components", () => {
  it("renders the five headline figures and the provider/Meterline split", () => {
    const html = renderToStaticMarkup(<HeadlineCards headline={d.headline} />);
    for (const label of [
      "Current monthly spend",
      "Optimized monthly spend",
      "Monthly savings (est.)",
      "Annual savings (est.)",
      "Savings",
    ]) {
      expect(html).toContain(label);
    }
    expect(html).toContain(d.headline.monthlyBaseline);
    expect(html).toContain("official provider pricing");
    expect(html).toContain("assumed");
  });
  it("renders an accessible lever chart with every lever", () => {
    const html = renderToStaticMarkup(
      <LeverChart levers={d.levers} headline={d.headline} />,
    );
    expect(html).toContain('role="img"');
    for (const l of d.levers) expect(html).toContain(l.label);
    expect(html).toContain("Assumed Meterline offer");
  });
  it("renders breakdown rows, alternatives and trade-offs", () => {
    const html = renderToStaticMarkup(<LineBreakdown lines={d.lines} />);
    expect(html).toContain("Support bot");
    expect(html).toContain("Recommendation:");
    expect(html).toContain("Recommended");
    expect(html).toContain("per 1M tokens");
    expect(html).toContain(d.lines[0]!.baseline);
  });
  it("shows a clean message when a workload has no alternatives", () => {
    const base = d.lines[0]!;
    const html = renderToStaticMarkup(
      <LineBreakdown
        lines={[{ ...base, alternatives: [], levers: [], explanation: [] }]}
      />,
    );
    expect(html).not.toContain("Alternatives and lever detail");
    expect(html).not.toContain("<details");
    expect(html).not.toContain("<ol");
    expect(html).not.toContain("<h4");
    expect(html).not.toContain("per 1M tokens");
  });
  it("hides empty alternatives, blank tradeoffs and blank lever rows", () => {
    const base = d.lines[0]!;
    const good = base.alternatives[0]!;
    const html = renderToStaticMarkup(
      <LineBreakdown
        lines={[
          {
            ...base,
            alternatives: [
              { ...good, tradeoffs: ["  ", ""] },
              { ...good, rank: 2, models: [] },
              { ...good, rank: 3, finalCost: "" },
            ],
            levers: [
              { label: " ", saving: "$0", applied: false, reason: "x" },
              { label: "Caching", saving: "$0", applied: false, reason: "" },
            ],
          },
        ]}
      />,
    );
    expect(html).toContain("Top option");
    expect(html.match(/<ol/g)).toHaveLength(1);
    expect(html.match(/rounded-xl border border-line/g)).toHaveLength(1);
    expect(html).not.toContain("list-disc pl-5 text-ink-600");
    expect(html).toContain("Caching</span>: skipped</li>");
    expect(html).not.toContain("No additional alternatives");
  });
  it("public report from a legacy snapshot with empty alternatives/levers renders no empty sections", () => {
    const legacy = {
      version: 1 as const,
      dashboard: {
        ...d,
        lines: d.lines.map((l) => ({
          ...l,
          alternatives: [],
          levers: [],
          explanation: [],
        })),
      },
    };
    const html = renderToStaticMarkup(<PublicReport snapshot={legacy} />);
    expect(html).not.toContain("Alternatives and lever detail");
    expect(html).not.toContain("<h4");
    expect(html).not.toContain("Top 0 options");
    expect(html).not.toMatch(/<ol[^>]*><\/ol>/);
    expect(html).not.toMatch(/<ul[^>]*><\/ul>/);
  });
  it("hostile snapshot: blank strings, empty objects and nulls render nothing", () => {
    const base = d.lines[0]!;
    const blankModel = {
      name: " ",
      sharePct: "",
      tier: "",
      inputPer1M: "",
      outputPer1M: "",
    };
    const junk = {
      rank: 1,
      kind: "stay",
      title: "",
      isRecommended: false,
      models: [blankModel, {}, null],
      finalCost: "",
      saving: "",
      tradeoffs: ["", "  ", null],
    };
    const lines = [
      {
        ...base,
        alternatives: [{}, null, junk, { ...junk, title: "Real title" }],
        levers: [
          {},
          null,
          { label: "", saving: "", applied: false, reason: "" },
        ],
        explanation: ["", "  "],
      },
    ] as unknown as typeof d.lines;
    const html = renderToStaticMarkup(
      <PublicReport snapshot={{ version: 1, dashboard: { ...d, lines } }} />,
    );
    expect(html).not.toContain("Alternatives and lever detail");
    expect(html).not.toContain("<details");
    expect(html).not.toContain("<h4");
    expect(html).not.toMatch(/<li[^>]*><\/li>/);
    expect(html).not.toMatch(/<(ol|ul)[^>]*><\/\1>/);
    // baseline numbers still shown
    expect(html).toContain(base.baseline);
  });
  it("keeps valid entries next to junk, with spaced pricing labels", () => {
    const base = d.lines[0]!;
    const good = base.alternatives[0]!;
    const html = renderToStaticMarkup(
      <LineBreakdown
        lines={[
          {
            ...base,
            alternatives: [{}, good, { ...good, models: [{}] }],
          } as unknown as typeof base,
        ]}
      />,
    );
    expect(html).toContain("Top option");
    expect(html).toContain(good.models[0]!.name);
    expect(html).toContain(good.finalCost);
    // labels are separate, separated spans: never "100.0% of requestsMid-tier"
    expect(html).toContain('aria-hidden="true"');
    expect(html.match(/aria-hidden="true"/g)!.length).toBeGreaterThanOrEqual(3);
    expect(html).toMatch(/\$[\d.]+ in \/ \$[\d.]+ out per 1M tokens/);
  });
  it("public report with populated data still renders alternatives and levers", () => {
    const html = renderToStaticMarkup(
      <PublicReport snapshot={{ version: 1, dashboard: d }} />,
    );
    expect(html).toContain("per 1M tokens");
    expect(html).toContain("Levers for this workload");
    expect(html).not.toContain("No additional alternatives");
  });
  it("renders the Meterline callout with the assumed-offer disclaimer", () => {
    const html = renderToStaticMarkup(
      <MeterlineCallout headline={d.headline} />,
    );
    expect(html).toContain("$1,000");
    expect(html).toContain("not an official provider");
  });
  it("renders honest low-savings and no-change messages with an alerts offer", () => {
    const low = renderToStaticMarkup(
      <AlertsCta monthlySavings="$12.00" noChange={false} lines={lines} />,
    );
    expect(low).toContain("$12.00");
    expect(low).toContain("Tell me when prices change for my stack");
    expect(low).toContain("Notify me");
    const none = renderToStaticMarkup(
      <AlertsCta monthlySavings="$0.00" noChange lines={lines} />,
    );
    expect(none).toContain("already running efficiently");
  });
  it("renders assumptions", () => {
    const html = renderToStaticMarkup(
      <AssumptionsPanel items={d.assumptions} />,
    );
    expect(html).toContain("Assumptions behind this estimate");
    expect(html).toContain("committed capacity");
  });
  it("shows a loading skeleton before saved data is available", () => {
    const html = renderToStaticMarkup(<ResultsDashboard />);
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain("Your estimated savings");
  });

  it("renders the lead form with optional fields, consent, honeypot and the call offer", () => {
    const html = renderToStaticMarkup(
      <LeadForm
        intent="report"
        lines={lines}
        offerCall
        title="Email me"
        description="d"
        submitLabel="Send"
        consentLabel="Email me this estimate."
      />,
    );
    for (const text of [
      "Work email",
      "Company (optional)",
      "Role (optional)",
      "Monthly LLM spend (optional)",
      "Under $1,000",
      "call with Meterline",
      "Email me this estimate.",
      "Unsubscribe any time",
    ]) {
      expect(html).toContain(text);
    }
    expect(html).toContain('name="website"');
    expect(html).toContain('tabindex="-1"');
    expect(html).not.toContain("call with Meterline".toUpperCase());
    const plain = renderToStaticMarkup(
      <LeadForm
        intent="report"
        lines={lines}
        title="t"
        description="d"
        submitLabel="Send"
        consentLabel="c"
      />,
    );
    expect(plain).not.toContain("call with Meterline");
  });

  it("renders the share panel with a privacy explanation and no link before creation", () => {
    const html = renderToStaticMarkup(<SharePanel lines={lines} />);
    expect(html).toContain("Create public link");
    expect(html).toContain("never included");
    expect(html).toContain("Anyone with the link can view it");
    expect(html).not.toContain("/r/");
  });
});
