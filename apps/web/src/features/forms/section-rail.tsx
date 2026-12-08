// A way to each section of a long form, marked once the section is complete.
import { PageLink } from "@/ui/page-link";
import { StepMark } from "@/ui/step-mark";
import { sectionAnchor } from "./section-anchor";

type RailSection = Readonly<{ key: string; label: string; complete: boolean }>;

type Props = Readonly<{
  label: string;
  // Read out after a section that is complete, which sight is shown by its mark.
  done: string;
  sections: ReadonlyArray<RailSection>;
}>;

export function SectionRail({ label, done, sections }: Props) {
  return (
    <nav aria-label={label}>
      <ol className="grid gap-1">
        {sections.map((section, at) => (
          <li key={section.key}>
            <PageLink
              href={`#${sectionAnchor(section.key)}`}
              className="tap-target w-full gap-3 rounded-control px-2 text-note hover:bg-sunken"
            >
              <StepMark state={section.complete ? "done" : "upcoming"}>
                {section.complete ? "✓" : at + 1}
              </StepMark>
              <span className="min-w-0">
                {section.label}
                {section.complete && <span className="sr-only"> {done}</span>}
              </span>
            </PageLink>
          </li>
        ))}
      </ol>
    </nav>
  );
}
