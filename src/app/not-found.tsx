import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { ROUTES } from "@/lib/site";

export default function NotFound() {
  return (
    <Container className="py-24">
      <div className="mx-auto max-w-xl text-center">
        <p className="text-sm font-medium text-brand-700">404</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink-950">
          Page not found
        </h1>
        <p className="mt-4 text-lg text-ink-600">
          That page does not exist or the report link is no longer valid.
        </p>
        <ButtonLink href={ROUTES.home} className="mt-8">
          Back to home
        </ButtonLink>
      </div>
    </Container>
  );
}
