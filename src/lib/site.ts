export const SITE = {
  name: "Meterline",
  tagline: "Find out what your LLM bill should really cost.",
  description:
    "Describe your LLM workload in plain English and get a defensible, line-by-line breakdown of cheaper models, prompt caching, batch pricing and routing savings.",
  url: process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000",
} as const;

export const ROUTES = {
  home: "/",
  analyze: "/analyze",
} as const;

export interface NavLink {
  readonly label: string;
  readonly href: string;
}

export const NAV_LINKS: readonly NavLink[] = [
  { label: "How it works", href: "/#how-it-works" },
  { label: "Savings levers", href: "/#levers" },
  { label: "Trust", href: "/#trust" },
  { label: "FAQ", href: "/#faq" },
];

export const PROVIDERS: readonly string[] = [
  "OpenAI",
  "Anthropic",
  "Google Gemini",
  "Mistral",
  "DeepSeek",
  "Llama via Groq / Together",
];
