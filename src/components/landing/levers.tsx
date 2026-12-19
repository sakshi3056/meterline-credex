import type { ComponentType, SVGProps } from "react";
import { Card } from "@/components/ui/card";
import {
  BatchIcon,
  CacheIcon,
  CommitIcon,
  DowngradeIcon,
  RouteIcon,
} from "@/components/ui/icons";
import { Section } from "@/components/ui/section";

interface Lever {
  title: string;
  body: string;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
}

/** Listed in the order the engine will apply them. */
const LEVERS: readonly Lever[] = [
  {
    title: "Model downgrade",
    body: "The cheapest models whose quality tier meets your requirement for that task type.",
    Icon: DowngradeIcon,
  },
  {
    title: "Routing",
    body: "Send the easy share of requests to a small model; keep the hard ones where they are.",
    Icon: RouteIcon,
  },
  {
    title: "Prompt caching",
    body: "Savings on repeated prefixes, using each provider's real cache read and write pricing.",
    Icon: CacheIcon,
  },
  {
    title: "Batch pricing",
    body: "Discounted rates for the share of traffic that can wait up to 24 hours.",
    Icon: BatchIcon,
  },
  {
    title: "Committed capacity",
    body: "What Meterline's flat 20% discount off list price would add on top of everything above.",
    Icon: CommitIcon,
  },
];

export function Levers() {
  return (
    <Section
      id="levers"
      tone="muted"
      eyebrow="Savings levers"
      title="Five levers, applied in an order that never double-counts"
      description="Caching savings on a model you are about to replace are not real savings. The engine orders levers so each dollar is counted once, and shows you the order."
    >
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {LEVERS.map(({ title, body, Icon }, index) => (
          <li key={title}>
            <Card interactive className="h-full p-6">
              <div className="flex items-center justify-between">
                <span className="flex size-10 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                  <Icon />
                </span>
                <span className="tabular text-xs font-medium text-ink-500">
                  Step {index + 1}
                </span>
              </div>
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
