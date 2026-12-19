import Link from "next/link";
import { cn } from "@/lib/cn";
import { ROUTES, SITE } from "@/lib/site";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={cn("size-7", className)}
      aria-hidden="true"
      focusable="false"
    >
      <rect width="32" height="32" rx="8" className="fill-ink-950" />
      <rect x="7" y="8" width="18" height="3.5" rx="1.75" fill="#fff" />
      <rect x="7" y="14.25" width="12.5" height="3.5" rx="1.75" fill="#fff" />
      <rect
        x="7"
        y="20.5"
        width="7"
        height="3.5"
        rx="1.75"
        className="fill-brand-200"
      />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <Link
      href={ROUTES.home}
      aria-label={`${SITE.name} home`}
      className={cn(
        "inline-flex items-center gap-2.5 rounded-md text-lg font-semibold tracking-tight text-ink-950 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-600",
        className,
      )}
    >
      <LogoMark />
      {SITE.name}
    </Link>
  );
}
