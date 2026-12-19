import { Card } from "@/components/ui/card";

export function AssumptionsPanel({ items }: { items: string[] }) {
  return (
    <Card
      className="p-5 sm:p-6"
      role="region"
      aria-labelledby="assumptions-heading"
    >
      <h2
        id="assumptions-heading"
        className="text-lg font-semibold text-ink-950"
      >
        Assumptions behind this estimate
      </h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-ink-700">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </Card>
  );
}
