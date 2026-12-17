// What a Volunteer is told before the questions (S05): going on starts a draft,
// going back leaves nothing behind.
import { publicPlacementAt } from "@/features/site/routes";
import { ACTION_STYLE, SECONDARY_IN_ROW_STYLE } from "@/ui/action-style";
import { PendingButton } from "@/ui/form/pending-button";
import { PageLink } from "@/ui/page-link";
import { PADDED_PANEL } from "@/ui/surface";
import { startApplication } from "./actions";
import { applyCopy } from "./copy";

const { explain } = applyCopy;

export function Explanation({ slug }: Readonly<{ slug: string }>) {
  return (
    <section aria-labelledby="before-applying" className={PADDED_PANEL}>
      <h2 id="before-applying" className="mb-3 text-small font-semibold">
        {explain.heading}
      </h2>
      <p className="mb-6 text-note whitespace-pre-line">{explain.body}</p>
      <form action={startApplication.bind(null, slug)} className="flex flex-wrap gap-3">
        <PageLink href={publicPlacementAt(slug)} className={SECONDARY_IN_ROW_STYLE}>
          {explain.cancel}
        </PageLink>
        <PendingButton
          arrow
          pendingLabel={explain.continuing}
          className={`${ACTION_STYLE} grow text-left wide:grow-0`}
        >
          {explain.continue}
        </PendingButton>
      </form>
    </section>
  );
}
