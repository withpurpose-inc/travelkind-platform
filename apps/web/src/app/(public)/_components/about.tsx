import { Eyebrow } from "@/ui/eyebrow";
import { SectionHeading } from "@/ui/section-heading";
import { StackedLines } from "@/ui/stacked-lines";
import { PADDED_PANEL } from "@/ui/surface";
import { siteCopy } from "@/features/site/copy";
import { homeSections } from "@/features/site/routes";

export function About() {
  const { eyebrow, titleLines, placeholder, body } = siteCopy.about;
  return (
    <section
      id={homeSections.about}
      className="page-column grid gap-2.5 border-t border-line py-11 wide:grid-cols-2 wide:gap-12 wide:py-16"
    >
      <div>
        <Eyebrow size="large">{eyebrow}</Eyebrow>
        <SectionHeading>
          <StackedLines lines={titleLines} />
        </SectionHeading>
      </div>
      <div className={`self-start text-small wrap-anywhere ${PADDED_PANEL}`}>
        <p className="mb-3.5">{placeholder}</p>
        <p>{body}</p>
      </div>
    </section>
  );
}
