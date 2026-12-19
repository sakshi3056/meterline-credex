import { Section } from "@/components/ui/section";

interface FaqItem {
  question: string;
  answer: string;
}

const FAQ_ITEMS: readonly FaqItem[] = [
  {
    question: "Is my data stored?",
    answer:
      "Nothing is saved until you choose to save a report. A saved report keeps your workload lines (models, volumes, token counts) and the calculated savings so it can be shared. Your email is used only to send you the link and is never shown on the public page.",
  },
  {
    question: "How accurate is this?",
    answer:
      "Current costs use published per-token prices, so they are as accurate as the numbers you enter. Savings are estimates: each lever states its assumptions (for example the routing split), and model tiers follow each provider's own documentation, and the rules for which tier may replace which are labelled judgment. Always test a cheaper model on your own prompts before switching.",
  },
  {
    question: "Why does an AI model only handle the intake step?",
    answer:
      "Turning free text into structured fields is where a language model helps. Costs and recommendations need to be repeatable and auditable, so they come from deterministic code. You review and edit extracted values before anything is calculated.",
  },
  {
    question: "What if the AI intake is down or gets my description wrong?",
    answer:
      "Extracted values are validated against a schema, and inferred fields are marked so you can correct them. If the AI call fails, times out or returns invalid data, you land on the manual form with a clear message. The tool works with the AI turned off.",
  },
  {
    question: "Why is this free, and what does Meterline get?",
    answer:
      "Meterline sells committed-use API capacity at a discount and runs a routing gateway. Teams with large workloads may want help capturing more savings, so we offer a call when the numbers justify it. If your savings are small, we say so.",
  },
];

export function Faq() {
  return (
    <Section
      id="faq"
      tone="muted"
      eyebrow="FAQ"
      title="Straight answers before you start"
    >
      <div className="max-w-3xl divide-y divide-line rounded-2xl border border-line bg-surface shadow-xs">
        {FAQ_ITEMS.map((item) => (
          <details key={item.question} className="group px-6 py-5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left text-base font-medium text-ink-950 marker:hidden [&::-webkit-details-marker]:hidden">
              {item.question}
              <span
                aria-hidden="true"
                className="text-xl leading-none text-ink-500 transition-transform group-open:rotate-45 motion-reduce:transition-none"
              >
                +
              </span>
            </summary>
            <p className="mt-3 pr-8 text-ink-600">{item.answer}</p>
          </details>
        ))}
      </div>
    </Section>
  );
}
