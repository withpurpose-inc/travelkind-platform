import { siteCopy } from "@/features/site/copy";
import { routes } from "@/features/site/routes";
import { ActionLink } from "@/ui/action-link";
import { PageHero } from "@/ui/page-hero";

export function Hero() {
  const { titleLines, action, ...words } = siteCopy.hero;
  return (
    <PageHero
      {...words}
      lines={titleLines}
      actions={<ActionLink href={routes.placements}>{action}</ActionLink>}
    />
  );
}
