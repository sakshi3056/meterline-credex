import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { CheckIcon, ArrowRightIcon } from "@/components/ui/icons";
import { Container } from "@/components/ui/container";
import { ROUTES } from "@/lib/site";
import { ReportPreview } from "./report-preview";

const ASSURANCES = [
  "Free, no login",
  "Email only after you see results",
  "Deterministic math, sourced prices",
] as const;

export function Hero() {
  return (
    <section aria-labelledby="hero-heading" className="pt-14 pb-20 sm:pt-20">
      <Container className="grid items-center gap-14 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
        <div>
          <Badge tone="brand" className="mb-6">
            Free LLM cost optimizer
          </Badge>
          <h1
            id="hero-heading"
            className="text-4xl font-semibold tracking-tight text-balance text-ink-950 sm:text-5xl lg:text-[3.5rem] lg:leading-[1.05]"
          >
            Find out what your LLM bill should really cost.
          </h1>
          <p className="mt-6 max-w-xl text-lg text-pretty text-ink-600 sm:text-xl">
            Describe your workload in plain English. Get a defensible,
            line-by-line breakdown of cheaper models, caching, batching and
            routing savings in seconds.
          </p>

          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href={ROUTES.analyze} size="lg">
              Analyze my workload
              <ArrowRightIcon className="size-5" />
            </ButtonLink>
            <ButtonLink href="/#how-it-works" variant="secondary" size="lg">
              See how it works
            </ButtonLink>
          </div>

          <ul className="mt-8 flex flex-col gap-2.5 text-sm text-ink-600 sm:flex-row sm:flex-wrap sm:gap-x-6">
            {ASSURANCES.map((item) => (
              <li key={item} className="flex items-center gap-2">
                <CheckIcon className="size-4 text-brand-600" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <ReportPreview />
      </Container>
    </section>
  );
}
