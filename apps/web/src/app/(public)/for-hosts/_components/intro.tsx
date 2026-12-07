import { siteCopy } from "@/features/site/copy";
import { hostSignUp, routes } from "@/features/site/routes";
import { QUIET_STYLE } from "@/ui/action-style";
import { ActionLink } from "@/ui/action-link";
import { PageHero } from "@/ui/page-hero";
import { PageLink } from "@/ui/page-link";

export function HostIntro() {
  const { back, eyebrow, titleLines, intro, placeholder, create, signIn, note } = siteCopy.hosts;
  return (
    <PageHero
      before={
        <PageLink href={routes.home} className="tap-target mb-6 text-note text-link">
          {back}
        </PageLink>
      }
      eyebrow={eyebrow}
      lines={titleLines}
      intro={intro}
      placeholder={placeholder}
      note={note}
      actions={
        <div className="flex flex-col items-start gap-5 wide:flex-row wide:items-center wide:gap-8">
          <ActionLink href={hostSignUp}>{create}</ActionLink>
          <PageLink href={routes.signIn} className={QUIET_STYLE}>
            {signIn}
          </PageLink>
        </div>
      }
    />
  );
}
