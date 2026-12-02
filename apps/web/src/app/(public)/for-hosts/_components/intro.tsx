import { siteCopy } from "@/features/site/copy";
import { hostSignUp, routes } from "@/features/site/routes";
import { ActionLink } from "@/ui/action-link";
import { HeroTitle } from "@/ui/hero-title";
import { PageLink } from "@/ui/page-link";

export function HostIntro() {
  const { back, eyebrow, titleLines, intro, placeholder, create, signIn, note } = siteCopy.hosts;
  return (
    <section className="page-column py-12 wide:pt-19 wide:pb-17">
      <PageLink href={routes.home} className="tap-target mb-6 text-note text-link">
        {back}
      </PageLink>
      <HeroTitle eyebrow={eyebrow} lines={titleLines} />
      <p className="mb-3.5 max-w-152.5 text-step wide:text-lead">{intro}</p>
      <p className="mb-7.5 text-note">{placeholder}</p>
      <div className="flex flex-col items-start gap-5 wide:flex-row wide:items-center wide:gap-8">
        <ActionLink href={hostSignUp}>{create}</ActionLink>
        <PageLink href={routes.signIn} className="tap-target text-small text-link underline">
          {signIn}
        </PageLink>
      </div>
      <p className="mt-5 mb-3 max-w-162.5 text-caption">{note}</p>
    </section>
  );
}
