import Link from "next/link";
import { Container } from "@/components/ui/container";
import { Logo } from "@/components/ui/logo";
import { NAV_LINKS, ROUTES, SITE } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-surface">
      <Container className="grid gap-10 py-14 md:grid-cols-[1.5fr_1fr_1fr]">
        <div className="max-w-sm">
          <Logo />
          <p className="mt-4 text-sm text-ink-600">
            A free tool that shows what your LLM workload costs today and what
            it could cost, with every price traced to a provider page.
          </p>
        </div>

        <nav aria-label="Footer">
          <h2 className="text-sm font-semibold text-ink-950">Product</h2>
          <ul className="mt-4 space-y-3 text-sm">
            <li>
              <Link
                href={ROUTES.analyze}
                className="text-ink-600 hover:text-ink-950"
              >
                Analyze my workload
              </Link>
            </li>
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="text-ink-600 hover:text-ink-950"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <h2 className="text-sm font-semibold text-ink-950">About us</h2>
          <p className="mt-4 text-sm text-ink-600">
            {SITE.name} sells committed-use LLM API capacity and a routing
            gateway at a discount.
          </p>
        </div>
      </Container>
      <div className="border-t border-line">
        <Container className="flex flex-col gap-2 py-6 text-xs text-ink-500 sm:flex-row sm:justify-between">
          <p>
            © {SITE.name}, a fictional company created for a hiring assignment.
          </p>
          <p>
            Estimates only. Provider prices change; check before committing.
          </p>
        </Container>
      </div>
    </footer>
  );
}
