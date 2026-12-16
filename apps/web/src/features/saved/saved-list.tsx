// A Volunteer's saved placements, the latest first. One no longer published shows
// nothing of what it was, only that it is gone, until it is removed.
import { referenceOf, type Form, type Page, type SavedEntry } from "@travelkind/core";
import { titleOf } from "@/features/placements/names";
import { PlacementCard } from "@/features/placements/placement-card";
import { routes } from "@/features/site/routes";
import { Pager, pagesOf } from "@/ui/pager";
import { PADDED_PANEL } from "@/ui/surface";
import { EmptyState } from "@/ui/workspace/empty-state";
import { savedCopy } from "./copy";
import { SaveControl } from "./save-control";

type Props = Readonly<{ form: Form; list: Page<SavedEntry> }>;

export function SavedList({ form, list }: Props) {
  const { items, page, hasMore } = list;
  if (items.length === 0) return <EmptyState>{savedCopy.none}</EmptyState>;
  // Every one listed is saved.
  const saving = { as: "volunteer", saved: new Set(items.map(({ slug }) => slug)) } as const;
  const control = ({ slug }: SavedEntry, of: string) => (
    <SaveControl slug={slug} of={of} saving={saving} />
  );
  const { pager } = savedCopy;
  return (
    <>
      <ul className="grid gap-4">
        {items.map((entry) =>
          entry.placement ? (
            <PlacementCard
              key={entry.slug}
              form={form}
              placement={entry.placement}
              actions={control(entry, titleOf(entry.placement.answers))}
            />
          ) : (
            <li key={entry.slug} className={PADDED_PANEL}>
              <p className="text-note font-semibold">{referenceOf(entry.number)}</p>
              <p className="mt-2 mb-4 text-small">{savedCopy.gone}</p>
              {control(entry, referenceOf(entry.number))}
            </li>
          ),
        )}
      </ul>
      <Pager
        label={pager.label}
        page={page}
        hasMore={hasMore}
        hrefFor={pagesOf(routes.volunteer)}
        words={pager}
      />
    </>
  );
}
