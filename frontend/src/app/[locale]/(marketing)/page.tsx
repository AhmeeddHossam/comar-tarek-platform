import Hero from "@/components/marketing/Hero";
import HowItWorks from "@/components/marketing/HowItWorks";
import Testimonials from "@/components/marketing/Testimonials";
import Tiers from "@/components/marketing/Tiers";
import TierComparison from "@/components/marketing/TierComparison";
import FAQ from "@/components/marketing/FAQ";
import About from "@/components/marketing/About";

export default function HomePage() {
  return (
    <>
      <Hero />
      <HowItWorks />
      <Testimonials />
      <Tiers />
      <TierComparison />
      <FAQ />
      <About />
    </>
  );
}
