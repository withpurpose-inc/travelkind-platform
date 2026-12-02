import { ActionLink } from "@/ui/action-link";
import { HeroTitle } from "@/ui/hero-title";
import { siteCopy } from "@/features/site/copy";
import { routes } from "@/features/site/routes";

export function Hero() {
  const { eyebrow, titleLines, intro, placeholder, action, note } = siteCopy.hero;
  return (
    <section className="page-column py-12 wide:pt-19 wide:pb-17">
      <HeroTitle eyebrow={eyebrow} lines={titleLines} />
      <p className="mb-3.5 max-w-152.5 text-step wide:text-lead">{intro}</p>
      <p className="mb-7.5 text-note">{placeholder}</p>
      <ActionLink href={routes.placements}>{action}</ActionLink>
      <p className="mt-5 mb-3 max-w-162.5 text-caption">{note}</p>
    </section>
  );
}
