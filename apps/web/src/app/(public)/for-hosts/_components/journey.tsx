import { siteCopy } from "@/features/site/copy";
import { Eyebrow } from "@/ui/eyebrow";
import { SectionHeading } from "@/ui/section-heading";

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
      <ol className="mb-7 grid gap-7 wide:grid-cols-3 wide:gap-10">
        {steps.map(({ label, title: step, body }) => (
          <li key={label} className="border-t border-line-strong pt-5">
            <span className="text-caption text-link">{label}</span>
            <h3 className="my-3.5 text-step font-medium leading-subheading tracking-subheading">
              {step}
            </h3>
            <p className="text-small">{body}</p>
          </li>
        ))}
      </ol>
      <div className="border-t border-line pt-6">
        <h3 className="mb-3 text-step font-medium leading-subheading tracking-subheading">
          {followup.title}
        </h3>
        <p className="max-w-185 text-small">{followup.body}</p>
      </div>
    </section>
  );
}
