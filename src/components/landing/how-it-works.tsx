import { Card } from "@/components/ui/card";
import { Section } from "@/components/ui/section";

const STEPS = [
  {
    title: "Describe your workload",
    body: "Type it in plain English or fill in the form: models, requests per month, token lengths, task type and quality needs. You review every extracted value before anything is calculated.",
  },
  {
    title: "Get a line-by-line breakdown",
    body: "A deterministic engine prices each line from published rates, then applies downgrade, caching, batch, routing and committed-capacity levers in a stated order.",
  },
  {
    title: "Save and share the report",
    body: "Every report gets its own public link with a preview image. Your email and company name are never shown on the shared version.",
  },
] as const;

export function HowItWorks() {
  return (
    <Section
      id="how-it-works"
      eyebrow="How it works"
      title="From a rough description to a defensible number"
      description="No spreadsheet, no signup. You see the full result first; email is optional and comes last."
    >
      <ol className="grid gap-5 md:grid-cols-3">
        {STEPS.map((step, index) => (
          <li key={step.title}>
            <Card interactive className="h-full p-6">
              <span className="tabular flex size-8 items-center justify-center rounded-full bg-brand-50 text-sm font-semibold text-brand-700">
                {index + 1}
              </span>
              <h3 className="mt-5 text-lg font-semibold text-ink-950">
                {step.title}
              </h3>
              <p className="mt-2 text-ink-600">{step.body}</p>
            </Card>
          </li>
        ))}
      </ol>
    </Section>
  );
}
