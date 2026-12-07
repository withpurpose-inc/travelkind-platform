import { Eyebrow } from "@/ui/eyebrow";
import { SectionHeading } from "@/ui/section-heading";
import { JourneyCards } from "@/ui/journey-cards";
import { siteCopy } from "@/features/site/copy";
import { homeSections } from "@/features/site/routes";

const TITLE_ID = "how-it-works-title";
const stepNumber = (index: number) => String(index + 1).padStart(2, "0");

export function HowItWorks() {
  const { eyebrow, title, aside, steps, costNote } = siteCopy.howItWorks;
  return (
    <section
      id={homeSections.howItWorks}
      aria-labelledby={TITLE_ID}
      className="page-column py-11 wide:py-16"
    >
      <div className="wide:flex wide:items-end wide:justify-between wide:gap-8">
        <div>
          <Eyebrow>{eyebrow}</Eyebrow>
          <SectionHeading id={TITLE_ID}>{title}</SectionHeading>
        </div>
        <p className="mb-7.5 text-note wide:mb-3.25">{aside}</p>
      </div>
      <div className="mt-5">
        <JourneyCards
          stages={steps.map((step, index) => ({ marker: stepNumber(index), ...step }))}
        />
      </div>
      <p className="mb-3 border-l-3 border-line-strong bg-sunken px-5 py-4 text-caption">
        {costNote}
      </p>
    </section>
  );
}
