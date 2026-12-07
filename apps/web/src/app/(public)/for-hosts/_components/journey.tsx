import { siteCopy } from "@/features/site/copy";
import { Eyebrow } from "@/ui/eyebrow";
import { SectionHeading } from "@/ui/section-heading";
import { JourneyCards } from "@/ui/journey-cards";
import { PADDED_PANEL } from "@/ui/surface";

const TITLE_ID = "host-journey-title";

export function HostJourney() {
  const { eyebrow, title, lead, steps, followup } = siteCopy.hosts.journey;
  return (
    <section
      aria-labelledby={TITLE_ID}
      className="page-column border-t border-line py-11 wide:py-16"
    >
      <Eyebrow>{eyebrow}</Eyebrow>
      <SectionHeading id={TITLE_ID}>{title}</SectionHeading>
      <p className="mb-7 max-w-152.5 text-small">{lead}</p>
      <JourneyCards stages={steps.map(({ label, ...step }) => ({ marker: label, ...step }))} />
      <div className={`wrap-anywhere ${PADDED_PANEL}`}>
        <h3 className="mb-3 text-step font-medium leading-subheading tracking-subheading">
          {followup.title}
        </h3>
        <p className="max-w-185 text-small">{followup.body}</p>
      </div>
    </section>
  );
}
