import { siteCopy } from "@/features/site/copy";
import { Eyebrow } from "@/ui/eyebrow";
import { SectionHeading } from "@/ui/section-heading";

const TITLE_ID = "host-practical-title";

export function HostPractical() {
  const { eyebrow, title, paragraphs } = siteCopy.hosts.practical;
  return (
    <section
      aria-labelledby={TITLE_ID}
      className="page-column border-t border-line py-11 wide:py-16"
    >
      <Eyebrow>{eyebrow}</Eyebrow>
      <SectionHeading id={TITLE_ID}>{title}</SectionHeading>
      <div className="max-w-152.5 text-small">
        {paragraphs.map((text) => (
          <p key={text} className="mb-3.5">
            {text}
          </p>
        ))}
      </div>
    </section>
  );
}
