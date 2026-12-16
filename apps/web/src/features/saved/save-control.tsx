// Saves a placement, or takes it off the list. A form, so that it works without
// scripts; a visitor is sent to sign up first and comes back.
import { withNext } from "@/features/roles/landing";
import { publicPlacementAt, routes } from "@/features/site/routes";
import { SECONDARY_STYLE } from "@/ui/action-style";
import { PendingButton } from "@/ui/form/pending-button";
import { PageLink } from "@/ui/page-link";
import { removeSavedPlacement, savePlacement } from "./actions";
import { savedCopy } from "./copy";
import type { Saving } from "./saving";

type Props = Readonly<{
  slug: string;
  // Which placement: the button's name must tell it from the others on a page.
  of: string;
  saving: Saving;
  // As wide as the panel it is in, which also says where a saved one is found.
  full?: boolean;
}>;

export function SaveControl({ slug, of, saving, full = false }: Props) {
  // Its words may take two lines where there is little room.
  const style = `${SECONDARY_STYLE} py-2 text-center ${full ? "w-full" : ""}`;
  const named = (words: string) => `${words}: ${of}`;
  if (saving.as === "visitor") {
    return (
      <PageLink
        href={withNext(routes.signUp, publicPlacementAt(slug))}
        prefetch={false}
        aria-label={named(savedCopy.save)}
        className={style}
      >
        {savedCopy.save}
      </PageLink>
    );
  }
  const held = saving.saved.has(slug);
  const words = held ? savedCopy.remove : savedCopy.save;
  return (
    <form action={held ? removeSavedPlacement : savePlacement}>
      <input type="hidden" name="slug" value={slug} />
      <PendingButton
        label={named(words)}
        pendingLabel={held ? savedCopy.removing : savedCopy.saving}
        className={style}
      >
        {words}
      </PendingButton>
      {full && held && (
        <p className="mt-2 text-caption">
          {savedCopy.saved}{" "}
          <PageLink href={routes.volunteer} prefetch={false} className="text-link underline">
            {savedCopy.list}
          </PageLink>
        </p>
      )}
    </form>
  );
}
