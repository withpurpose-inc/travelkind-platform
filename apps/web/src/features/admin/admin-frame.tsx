// The frame of Admin's pages: an area's, with Admin's workspace in it. The
// workspace's links name Admin's pages, so only an Admin is sent them.
import type { ReactNode } from "react";
import { AreaFrame } from "@/features/roles/area-frame";
import { AREAS } from "@/features/roles/areas";
import { hasRole } from "@/server/guard";
import { Workspace } from "@/ui/workspace/workspace";
import { WorkspaceNav } from "@/ui/workspace/workspace-nav";
import { ADMIN_LINKS } from "./links";

export async function AdminWorkspace({ children }: Readonly<{ children: ReactNode }>) {
  if (!(await hasRole("admin"))) return children;
  const nav = <WorkspaceNav label={AREAS.admin.eyebrow} links={ADMIN_LINKS} />;
  return <Workspace nav={nav}>{children}</Workspace>;
}

export function AdminFrame({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <AreaFrame role="admin">
      <AdminWorkspace>{children}</AdminWorkspace>
    </AreaFrame>
  );
}
