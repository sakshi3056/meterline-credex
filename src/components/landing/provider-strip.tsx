import { Container } from "@/components/ui/container";
import { PROVIDERS } from "@/lib/site";

export function ProviderStrip() {
  return (
    <section
      aria-label="Supported providers"
      className="border-y border-line bg-surface/60 py-8"
    >
      <Container>
        <p className="text-center text-sm text-ink-500">
          Compares flagship, mid-tier and smallest models across
        </p>
        <ul className="mt-4 flex flex-wrap justify-center gap-x-8 gap-y-3 text-base font-medium text-ink-800">
          {PROVIDERS.map((provider) => (
            <li key={provider}>{provider}</li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
