import { Faq } from "@/components/landing/faq";
import { FinalCta } from "@/components/landing/final-cta";
import { Hero } from "@/components/landing/hero";
import { HonestSavings } from "@/components/landing/honest-savings";
import { HowItWorks } from "@/components/landing/how-it-works";
import { Levers } from "@/components/landing/levers";
import { Principles } from "@/components/landing/principles";
import { ProviderStrip } from "@/components/landing/provider-strip";

export default function HomePage() {
  return (
    <>
      <Hero />
      <ProviderStrip />
      <HowItWorks />
      <Levers />
      <Principles />
      <HonestSavings />
      <Faq />
      <FinalCta />
    </>
  );
}
