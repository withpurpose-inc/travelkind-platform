// A Host's placements as cards, each with where it stands and the one thing to
// do with it.
import { statusAfter, type Placement } from "@travelkind/core";
import { placementEditAt } from "@/features/site/routes";
import { SECONDARY_STYLE } from "@/ui/action-style";
import { formatDay } from "@/ui/day";
import { PageLink } from "@/ui/page-link";
import { PADDED_PANEL } from "@/ui/surface";
import { placementsCopy } from "./copy";
import { headingOf } from "./names";
import { PlacementStatusBadge } from "./status-badge";

const { actions, changed } = placementsCopy;

function actionFor({ status }: Placement) {
  if (!statusAfter(status, "save")) return actions.view;
  return status === "draft" ? actions.continue : actions.revise;
}

type Props = Readonly<{
  placements: ReadonlyArray<Placement>;
  // The level of each card's heading, under whatever heads the list.
  level?: 2 | 3;
}>;

export function PlacementList({ placements, level = 3 }: Props) {
  const Heading = `h${level}` as const;
  return (
    <ul className="grid gap-3">
      {placements.map((placement) => (
        <li key={placement.id} className={PADDED_PANEL}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <Heading className="min-w-0 text-small font-semibold">{headingOf(placement)}</Heading>
            <p>
              <PlacementStatusBadge status={placement.status} />
            </p>
          </div>
          <p className="mt-1 text-caption">
            {changed} {formatDay(placement.updatedAt)}
          </p>
          <PageLink
            href={placementEditAt(placement.id)}
            prefetch={false}
            className={`${SECONDARY_STYLE} mt-4`}
          >
            {actionFor(placement)}
            {/* Told apart from the same words on the other cards. */}
            <span className="sr-only">: {headingOf(placement)}</span>
            <span aria-hidden="true">→</span>
          </PageLink>
        </li>
      ))}
    </ul>
  );
}
