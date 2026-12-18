// What the queue says of each placement: which it is, whose, where it stands.
import { isBeingRevised, referenceOf, type Placement } from "@travelkind/core";
import { directoryCopy } from "@/features/directory/copy";
import { PlacementStatusBadge } from "@/features/placements/status-badge";
import { titleOf } from "@/features/placements/names";
import { reviewAt } from "@/features/site/routes";
import { formatDay } from "@/ui/day";
import { PageLink } from "@/ui/page-link";
import { StatusBadge } from "@/ui/workspace/status-badge";
import type { Column } from "@/ui/workspace/data-table";
import { reviewCopy } from "./copy";

const { queue } = reviewCopy;

// `hosts` names each organisation by its ID.
export const queueColumns = (
  hosts: ReadonlyMap<string, string>,
): ReadonlyArray<Column<Placement>> => [
  {
    heading: queue.placement,
    long: true,
    cell: (placement) => (
      <PageLink
        href={reviewAt(placement.id)}
        prefetch={false}
        className="tap-target text-link underline"
      >
        {referenceOf(placement.number)} · {titleOf(placement.answers)}
      </PageLink>
    ),
  },
  {
    heading: queue.host,
    long: true,
    cell: ({ organisationId }) => hosts.get(organisationId) ?? directoryCopy.organisations.unnamed,
  },
  { heading: queue.changed, cell: ({ updatedAt }) => formatDay(updatedAt) },
  {
    heading: queue.status,
    cell: (placement) => (
      <span className="flex flex-wrap items-center gap-2">
        <PlacementStatusBadge status={placement.status} />
        {isBeingRevised(placement) && <StatusBadge tone="positive">{queue.live}</StatusBadge>}
      </span>
    ),
  },
];
