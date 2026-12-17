import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CandidateList } from "@/features/candidates/candidate-list";
import { CandidateRows } from "@/features/candidates/candidate-rows";
import { candidatesCopy } from "@/features/candidates/copy";
import { PlacementCard } from "@/features/candidates/placement-card";
import { HostFrame } from "@/features/host/host-frame";
import { totalsOf } from "@/features/placements/totals";
import { hostApplicationsFor, routes } from "@/features/site/routes";
import { hasRole, requireRole } from "@/server/guard";
import { hostWorkspace } from "@/server/host-workspace";
import { pageAsked } from "@/server/search-params";
import { getServices } from "@/server/services";
import { BackLink } from "@/ui/back-link";
import { Pager, pagesOf } from "@/ui/pager";
import { PageHeader } from "@/ui/workspace/page-header";

// How many of each placement's applications the overview shows.
const SHOWN = 5;

// The title too is only for a Host: a refused visitor is otherwise sent it.
export async function generateMetadata(): Promise<Metadata> {
  return (await hasRole("host_member")) ? { title: candidatesCopy.title } : {};
}
// Made whole for each request: it depends on who asks (docs/02, ADR-01).
export const instant = false;

export default async function Candidates({ searchParams }: PageProps<"/host/applications">) {
  const actor = await requireRole("host_member", routes.hostApplications);
  const asked = await searchParams;
  const { organisation, counts, awaiting } = await hostWorkspace(actor);
  const { read } = getServices().applications;
  // Nothing for a Host with no organisation yet.
  const groups = (await read.candidateGroups(actor, SHOWN)) ?? [];
  const one =
    asked.placement === undefined
      ? undefined
      : groups.find(({ placement }) => placement.id === asked.placement);
  if (asked.placement !== undefined && !one) notFound();
  const found = one
    ? await read.listCandidates(actor, pageAsked(asked.page), { placementId: one.placement.id })
    : undefined;
  return (
    <HostFrame
      saved={!!organisation}
      placements={counts && totalsOf(counts).total}
      awaiting={awaiting}
    >
      <PageHeader eyebrow={candidatesCopy.eyebrow} title={candidatesCopy.title} />
      {one && found ? (
        <>
          <BackLink href={routes.hostApplications}>{candidatesCopy.backToAll}</BackLink>
          <PlacementCard placement={one.placement} counts={one.counts}>
            <CandidateRows applications={found.items} />
          </PlacementCard>
          <Pager
            label={candidatesCopy.pager.label}
            page={found.page}
            hasMore={found.hasMore}
            hrefFor={pagesOf(hostApplicationsFor(one.placement.id))}
            words={candidatesCopy.pager}
          />
        </>
      ) : (
        <CandidateList groups={groups} />
      )}
    </HostFrame>
  );
}
