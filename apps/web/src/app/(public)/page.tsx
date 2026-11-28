import { About } from "@/features/site/home/about";
import { Hero } from "@/features/site/home/hero";
import { HowItWorks } from "@/features/site/home/how-it-works";

export default function Home() {
  return (
    <>
      <Hero />
      <HowItWorks />
      <About />
    </>
  );
}
