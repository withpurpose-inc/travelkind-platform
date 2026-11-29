import { Eyebrow } from "@/ui/eyebrow";
import { SectionHeading } from "@/ui/section-heading";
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
      <ol className="mt-5 mb-7 grid gap-7 wide:grid-cols-3 wide:gap-10">
        {steps.map((step, index) => (
          <li key={step.title} className="border-t border-line-strong pt-5">
            <span className="text-caption text-link">{stepNumber(index)}</span>
            <h3 className="my-3.5 text-step font-medium leading-subheading tracking-subheading">
              {step.title}
            </h3>
            <p className="mb-3.5 text-small">{step.body}</p>
          </li>
        ))}
      </ol>
      <p className="mb-3 border-l-3 border-line-strong bg-sunken px-5 py-4 text-caption">
        {costNote}
      </p>
    </section>
  );
}
