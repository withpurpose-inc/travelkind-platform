import { siteCopy } from "@/features/site/copy";
import { Eyebrow } from "@/ui/eyebrow";
import { SectionHeading } from "@/ui/section-heading";
import { PADDED_PANEL } from "@/ui/surface";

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
      <div className="grid gap-4 wide:grid-cols-2">
        {paragraphs.map((text) => (
          <p key={text} className={`text-small wrap-anywhere ${PADDED_PANEL}`}>
            {text}
          </p>
        ))}
      </div>
    </section>
  );
}
