// A Host's candidates, grouped by the placement each applied to.
import type { CandidateGroup } from "@travelkind/core";
import { hostApplicationsFor } from "@/features/site/routes";
import { PageLink } from "@/ui/page-link";
import { Card } from "@/ui/workspace/card";
import { EmptyState } from "@/ui/workspace/empty-state";
import { candidatesCopy } from "./copy";
import { CandidateRows } from "./candidate-rows";
import { PlacementCard } from "./placement-card";
import { totalOf, waitingOf } from "./totals";

export function CandidateList({ groups }: Readonly<{ groups: ReadonlyArray<CandidateGroup> }>) {
  if (groups.length === 0) return <EmptyState>{candidatesCopy.none}</EmptyState>;
  const waiting = waitingOf(groups);
  return (
    <>
      <Card title={candidatesCopy.byPlacement}>
        <p className="mb-2 text-note font-semibold">
          {candidatesCopy.awaiting(waiting.count, waiting.placements)}
        </p>
        <p className="text-note">{candidatesCopy.intro}</p>
      </Card>
      {groups.map(({ placement, counts, latest }) => (
        <PlacementCard key={placement.id} placement={placement} counts={counts}>
          <CandidateRows applications={latest} />
          {totalOf(counts) > latest.length && (
            <PageLink
              href={hostApplicationsFor(placement.id)}
              prefetch={false}
              className="tap-target mt-3 text-note text-link underline"
            >
              {candidatesCopy.allOf(totalOf(counts))}
            </PageLink>
          )}
        </PlacementCard>
      ))}
    </>
  );
}
