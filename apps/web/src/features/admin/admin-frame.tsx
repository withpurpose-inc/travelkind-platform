// The frame of Admin's pages: an area's, with Admin's workspace in it. The
// workspace's links name Admin's pages, so only an Admin is sent them.
import type { ReactNode } from "react";
import { AreaFrame } from "@/features/roles/area-frame";
import { AREAS } from "@/features/roles/areas";
import { actorWith } from "@/server/guard";
import { getServices } from "@/server/services";
import { totalsOf } from "@/features/placements/totals";
import { Workspace } from "@/ui/workspace/workspace";
import { WorkspaceNav } from "@/ui/workspace/workspace-nav";
import { adminLinks } from "./links";

export async function AdminWorkspace({ children }: Readonly<{ children: ReactNode }>) {
  const actor = await actorWith("admin");
  if (!actor) return children;
  const queue = await getServices().placements.countQueue(actor);
  const links = adminLinks(queue && totalsOf(queue).awaiting);
  const nav = <WorkspaceNav label={AREAS.admin.eyebrow} links={links} />;
  return <Workspace nav={nav}>{children}</Workspace>;
}

export function AdminFrame({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <AreaFrame role="admin">
      <AdminWorkspace>{children}</AdminWorkspace>
    </AreaFrame>
  );
}
