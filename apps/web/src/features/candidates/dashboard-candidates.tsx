// The candidates on a Host's dashboard: who waits, ahead of everything else, and
// each placement that has applications.
import type { CandidateGroup } from "@travelkind/core";
import { hostApplicationsFor, routes } from "@/features/site/routes";
import { SECONDARY_STYLE } from "@/ui/action-style";
import { PageLink } from "@/ui/page-link";
import { ActionPanel } from "@/ui/workspace/action-panel";
import { RecordSection } from "@/ui/workspace/record-section";
import { candidatesCopy } from "./copy";
import { PlacementCard } from "./placement-card";
import { waitingOf } from "./totals";

type Props = Readonly<{ groups: ReadonlyArray<CandidateGroup> }>;

export function WaitingCandidates({ groups }: Props) {
  const { count, placements } = waitingOf(groups);
  if (count === 0) return null;
  return (
    <div className="mb-5">
      <ActionPanel
        eyebrow={candidatesCopy.eyebrow}
        title={candidatesCopy.awaitingTitle(count)}
        body={candidatesCopy.across(placements)}
        action={{ href: routes.hostApplications, label: candidatesCopy.reviewAll }}
      />
    </div>
  );
}

export function CandidatesByPlacement({ groups }: Props) {
  if (groups.length === 0) return null;
  return (
    <RecordSection title={candidatesCopy.byPlacement}>
      {groups.map(({ placement, counts }) => (
        <PlacementCard key={placement.id} placement={placement} counts={counts} level={3}>
          <PageLink
            href={hostApplicationsFor(placement.id)}
            prefetch={false}
            className="tap-target text-note text-link underline"
          >
            {candidatesCopy.reviewAll}
          </PageLink>
        </PlacementCard>
      ))}
      <PageLink href={routes.hostApplications} className={`${SECONDARY_STYLE} w-fit`}>
        {candidatesCopy.reviewEvery}
        <span aria-hidden="true">→</span>
      </PageLink>
    </RecordSection>
  );
}
