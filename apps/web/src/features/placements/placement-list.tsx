// A Host's placements as cards, each with where it stands and the one thing to
// do with it.
import type { Placement } from "@travelkind/core";
import { placementAt } from "@/features/site/routes";
import { QUIET_STYLE, SECONDARY_STYLE } from "@/ui/action-style";
import { formatDay } from "@/ui/day";
import { PageLink } from "@/ui/page-link";
import { PADDED_PANEL } from "@/ui/surface";
import { placementsCopy } from "./copy";
import { mainActionOf } from "./main-action";
import { headingOf } from "./names";
import { PlacementStatusBadge } from "./status-badge";

const { actions, changed } = placementsCopy;

type Props = Readonly<{
  placements: ReadonlyArray<Placement>;
  // The level of each card's heading, under whatever heads the list.
  level?: 2 | 3;
}>;

export function PlacementList({ placements, level = 3 }: Props) {
  const Heading = `h${level}` as const;
  return (
    <ul className="grid gap-3">
      {placements.map((placement) => {
        const main = mainActionOf(placement.id, placement.status);
        return (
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
            <div className="mt-4 flex flex-wrap gap-3">
              <PageLink href={main.href} prefetch={false} className={SECONDARY_STYLE}>
                {main.label}
                {/* Told apart from the same words on the other cards. */}
                <span className="sr-only">: {headingOf(placement)}</span>
                <span aria-hidden="true">→</span>
              </PageLink>
              <PageLink href={placementAt(placement.id)} prefetch={false} className={QUIET_STYLE}>
                {actions.status}
                <span className="sr-only">: {headingOf(placement)}</span>
              </PageLink>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
