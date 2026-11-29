import { About } from "./_components/about";
import { Hero } from "./_components/hero";
import { HowItWorks } from "./_components/how-it-works";

export default function Home() {
  return (
    <>
      <Hero />
      <HowItWorks />
      <About />
    </>
  );
}
