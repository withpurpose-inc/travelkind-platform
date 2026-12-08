// The placements on a Host's dashboard: the latest, and the way to the rest.
import type { Placement } from "@travelkind/core";
import { placementsCopy } from "@/features/placements/copy";
import { PlacementList } from "@/features/placements/placement-list";
import { routes } from "@/features/site/routes";
import { PageLink } from "@/ui/page-link";
import { EmptyState } from "@/ui/workspace/empty-state";
import { RecordSection } from "@/ui/workspace/record-section";
import { hostCopy } from "./copy";

// As many as the dashboard shows.
const LATEST_SHOWN = 3;

type Props = Readonly<{
  // The latest changed first: nothing while there can be none.
  latest?: ReadonlyArray<Placement>;
}>;

export function PlacementsSection({ latest }: Props) {
  const { title, about } = hostCopy.placements;
  return (
    <RecordSection title={title}>
      {latest && latest.length > 0 ? (
        <>
          <PlacementList placements={latest.slice(0, LATEST_SHOWN)} />
          <PageLink
            href={routes.hostPlacements}
            prefetch={false}
            className="tap-target mt-3 text-note text-link underline"
          >
            {placementsCopy.all}
          </PageLink>
        </>
      ) : (
        <EmptyState>
          <p className="mb-2">{about}</p>
          <p>{latest ? placementsCopy.none : placementsCopy.locked}</p>
        </EmptyState>
      )}
    </RecordSection>
  );
}
