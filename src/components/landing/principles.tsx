import type { ComponentType, SVGProps } from "react";
import { Card } from "@/components/ui/card";
import { CalculatorIcon, DocIcon, LinkIcon } from "@/components/ui/icons";
import { Section } from "@/components/ui/section";

interface Principle {
  title: string;
  body: string;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
}

const PRINCIPLES: readonly Principle[] = [
  {
    title: "AI reads your description. Code does the math.",
    body: "A language model only turns your text into editable fields. Costs and recommendations come from deterministic code, so the same input always gives the same answer. If the AI is unavailable, the manual form still works.",
    Icon: CalculatorIcon,
  },
  {
    title: "Every price and tier has a source",
    body: "Prices trace to official provider pricing pages with the date checked. Model tiers cite provider documentation; the rules for which tier may replace which are labelled judgment.",
    Icon: DocIcon,
  },
  {
    title: "Shareable without exposing you",
    body: "Public report links show models, volumes and savings. Email and company name are stripped, and the link preview shows your savings figure.",
    Icon: LinkIcon,
  },
];

export function Principles() {
  return (
    <Section
      id="trust"
      eyebrow="Why trust the numbers"
      title="Built so an engineer can check the work"
    >
      <ul className="grid gap-5 md:grid-cols-3">
        {PRINCIPLES.map(({ title, body, Icon }) => (
          <li key={title}>
            <Card className="h-full p-6">
              <span className="flex size-10 items-center justify-center rounded-lg bg-ink-100 text-ink-800">
                <Icon />
              </span>
              <h3 className="mt-5 text-lg font-semibold text-ink-950">
                {title}
              </h3>
              <p className="mt-2 text-ink-600">{body}</p>
            </Card>
          </li>
        ))}
      </ul>
    </Section>
  );
}
