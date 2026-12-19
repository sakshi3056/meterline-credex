import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Container } from "./container";

interface SectionProps {
  id: string;
  eyebrow?: string;
  title: string;
  description?: string;
  tone?: "default" | "muted";
  align?: "left" | "center";
  className?: string;
  children: ReactNode;
}

export function Section({
  id,
  eyebrow,
  title,
  description,
  tone = "default",
  align = "left",
  className,
  children,
}: SectionProps) {
  const headingId = `${id}-heading`;
  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className={cn(
        "scroll-mt-16 py-20 sm:py-24",
        tone === "muted" && "border-y border-line bg-surface/60",
        className,
      )}
    >
      <Container>
        <header
          className={cn(
            "max-w-2xl",
            align === "center" && "mx-auto text-center",
          )}
        >
          {eyebrow && (
            <p className="mb-3 text-sm font-medium text-brand-700">{eyebrow}</p>
          )}
          <h2
            id={headingId}
            className="text-3xl font-semibold tracking-tight text-balance text-ink-950 sm:text-4xl"
          >
            {title}
          </h2>
          {description && (
            <p className="mt-4 text-lg text-pretty text-ink-600">
              {description}
            </p>
          )}
        </header>
        <div className="mt-12">{children}</div>
      </Container>
    </section>
  );
}
