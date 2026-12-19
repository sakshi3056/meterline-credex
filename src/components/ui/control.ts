import type { FieldMark } from "@/lib/workload/draft";
import { cn } from "@/lib/cn";

interface ControlStateOptions {
  invalid?: boolean;
  mark?: FieldMark;
  className?: string;
}

/** Shared look for text inputs, selects and textareas. */
export function controlClass({
  invalid,
  mark,
  className,
}: ControlStateOptions = {}): string {
  return cn(
    "w-full rounded-lg border bg-surface px-3 text-sm text-ink-900 shadow-xs transition-colors placeholder:text-ink-400 disabled:opacity-60",
    "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-600",
    invalid
      ? "border-danger-600"
      : mark === "inferred"
        ? "border-amber-700/40 bg-amber-50"
        : mark === "missing"
          ? "border-dashed border-ink-400"
          : "border-line-strong hover:border-ink-400",
    className,
  );
}
