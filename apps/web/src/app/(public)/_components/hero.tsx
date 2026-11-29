import { ActionLink } from "@/ui/action-link";
import { Eyebrow } from "@/ui/eyebrow";
import { StackedLines } from "@/ui/stacked-lines";
import { siteCopy } from "@/features/site/copy";
import { routes } from "@/features/site/routes";

export function Hero() {
  const { eyebrow, titleLines, intro, placeholder, action, note } = siteCopy.hero;
  return (
    <section className="page-column py-12 wide:pt-19 wide:pb-17">
      <Eyebrow>{eyebrow}</Eyebrow>
      <h1 className="mb-6 max-w-215 text-hero font-medium leading-hero tracking-hero-narrow wide:tracking-hero">
        <StackedLines lines={titleLines} />
      </h1>
      <p className="mb-3.5 max-w-152.5 text-step wide:text-lead">{intro}</p>
      <p className="mb-7.5 text-note">{placeholder}</p>
      <ActionLink href={routes.placements}>{action}</ActionLink>
      <p className="mt-5 mb-3 max-w-162.5 text-caption">{note}</p>
    </section>
  );
}
