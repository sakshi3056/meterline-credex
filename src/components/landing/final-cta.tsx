import { ButtonLink } from "@/components/ui/button";
import { ArrowRightIcon } from "@/components/ui/icons";
import { Container } from "@/components/ui/container";
import { ROUTES } from "@/lib/site";

export function FinalCta() {
  return (
    <section aria-labelledby="cta-heading" className="py-20 sm:py-24">
      <Container>
        <div className="rounded-3xl bg-ink-950 px-6 py-14 text-center sm:px-12 sm:py-16">
          <h2
            id="cta-heading"
            className="mx-auto max-w-2xl text-3xl font-semibold tracking-tight text-balance text-white sm:text-4xl"
          >
            See what your workload could cost in under two minutes.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-lg text-ink-400">
            Free, no login. Review every number before you save anything.
          </p>
          <div className="mt-8 flex justify-center">
            <ButtonLink href={ROUTES.analyze} variant="inverse" size="lg">
              Analyze my workload
              <ArrowRightIcon className="size-5" />
            </ButtonLink>
          </div>
        </div>
      </Container>
    </section>
  );
}
