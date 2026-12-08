import { pageNumberOf } from "@travelkind/core";
import type { Metadata } from "next";
import { hostLinks } from "@/features/host/links";
import { placementsCopy } from "@/features/placements/copy";
import { CreatePlacement } from "@/features/placements/create-button";
import { PlacementList } from "@/features/placements/placement-list";
import { totalsOf } from "@/features/placements/totals";
import { AREAS } from "@/features/roles/areas";
import { routes } from "@/features/site/routes";
import { hasRole, requireRole } from "@/server/guard";
import { hostWorkspace } from "@/server/host-workspace";
import { getServices } from "@/server/services";
import { Pager } from "@/ui/pager";
import { EmptyState } from "@/ui/workspace/empty-state";
import { PageHeader } from "@/ui/workspace/page-header";
import { Workspace } from "@/ui/workspace/workspace";
import { WorkspaceNav } from "@/ui/workspace/workspace-nav";
import { createPlacement } from "./actions";

// The title too is only for a Host: a refused visitor is otherwise sent it.
export async function generateMetadata(): Promise<Metadata> {
  return (await hasRole("host_member")) ? { title: placementsCopy.title } : {};
}
// Made whole for each request: it depends on who asks (docs/02, ADR-01).
export const instant = false;

export default async function Placements({ searchParams }: PageProps<"/host/placements">) {
  const actor = await requireRole("host_member", routes.hostPlacements);
  const asked = (await searchParams).page;
  const page = pageNumberOf(typeof asked === "string" ? asked : undefined);
  const { organisation, mayCreate, counts } = await hostWorkspace(actor);
  const found = organisation ? await getServices().placements.listOwn(actor, page) : undefined;
  const links = hostLinks({
    saved: !!organisation,
    placements: counts && totalsOf(counts).total,
  });
  return (
    <Workspace nav={<WorkspaceNav label={AREAS.host_member.eyebrow} links={links} />}>
      <PageHeader
        eyebrow={placementsCopy.workspace}
        title={placementsCopy.title}
        aside={mayCreate && <CreatePlacement action={createPlacement} />}
      />
      {found && found.items.length > 0 ? (
        <PlacementList placements={found.items} level={2} />
      ) : (
        <EmptyState>{mayCreate ? placementsCopy.none : placementsCopy.locked}</EmptyState>
      )}
      {found && (
        <Pager
          label={placementsCopy.pager.label}
          page={found.page}
          hasMore={found.hasMore}
          hrefFor={(next) => `${routes.hostPlacements}?page=${next}`}
          words={placementsCopy.pager}
        />
      )}
    </Workspace>
  );
}
