import type { Metadata } from "next";
import { WorkloadBuilder } from "@/components/analyze/workload-builder";
import { Container } from "@/components/ui/container";

export const metadata: Metadata = { title: "Analyze your workload" };

export default function AnalyzePage() {
  return (
    <Container className="max-w-3xl py-12 sm:py-16">
      <header className="mb-10">
        <p className="text-sm font-medium text-brand-700">Step 1 of 2</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-balance text-ink-950 sm:text-4xl">
          Describe your LLM workload
        </h1>
        <p className="mt-3 text-lg text-pretty text-ink-600">
          Add one line per workload. Describe it in plain English to fill the
          form for you, or enter the numbers directly. Everything stays in your
          browser until you save a report.
        </p>
      </header>
      <WorkloadBuilder />
    </Container>
  );
}
