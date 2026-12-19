import { Container } from "@/components/ui/container";

export function HonestSavings() {
  return (
    <section aria-labelledby="honest-heading" className="pb-20 sm:pb-24">
      <Container>
        <div className="rounded-2xl border border-amber-700/15 bg-amber-50 p-8 sm:p-10 md:flex md:items-start md:gap-10">
          <h2
            id="honest-heading"
            className="text-2xl font-semibold tracking-tight text-balance text-ink-950 md:w-5/12"
          >
            Already efficient? We will say so.
          </h2>
          <p className="mt-3 text-lg text-pretty text-ink-700 md:mt-0 md:w-7/12">
            If your setup is already close to optimal, the report tells you
            plainly instead of inventing savings. You can opt in to a heads-up
            when prices drop for your stack. Large, inefficient workloads get a
            path to a conversation with Meterline.
          </p>
        </div>
      </Container>
    </section>
  );
}
