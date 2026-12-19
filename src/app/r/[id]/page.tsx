import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { PublicReport } from "@/components/results/public-report";
import { getReport } from "@/lib/server/reports";
import { SITE } from "@/lib/site";

// Reports are read per request (blocking), so a missing report is a real 404.
export const instant = false;

const PRIVATE_PAGE = {
  robots: { index: false, follow: false },
  referrer: "no-referrer",
} as const;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const lookup = await getReport(id);
  if (lookup.status !== "found") {
    return { title: "Report unavailable", ...PRIVATE_PAGE };
  }
  const h = lookup.snapshot.dashboard.headline;
  const title = `Estimated LLM savings: ${h.monthlySavings}/month`;
  const description = `${h.savingsPct} lower than current spend, about ${h.annualSavings} a year. An estimate from ${SITE.name} based on official provider list prices.`;
  return {
    title,
    description,
    ...PRIVATE_PAGE,
    openGraph: { type: "article", title, description, siteName: SITE.name },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function ReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const lookup = await getReport(id);
  if (lookup.status === "not_found") notFound();

  return (
    <Container className="py-12 sm:py-16">
      <header className="mb-10 max-w-3xl">
        <p className="text-sm font-medium text-brand-700">Shared report</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-balance text-ink-950 sm:text-4xl">
          Estimated LLM cost savings
        </h1>
      </header>
      {lookup.status === "unavailable" ? (
        <div className="space-y-4">
          <Alert tone="error" title="This report can't be loaded right now">
            The link is probably fine. Please try again in a moment.
          </Alert>
          <ButtonLink href="/" variant="secondary">
            Back to home
          </ButtonLink>
        </div>
      ) : (
        <PublicReport snapshot={lookup.snapshot} />
      )}
    </Container>
  );
}
