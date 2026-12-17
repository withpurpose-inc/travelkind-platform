// A Host's workspace page, with the links down its side.
import type { ReactNode } from "react";
import { AREAS } from "@/features/roles/areas";
import { Workspace } from "@/ui/workspace/workspace";
import { WorkspaceNav } from "@/ui/workspace/workspace-nav";
import { hostLinks } from "./links";

type Props = Parameters<typeof hostLinks>[0] & Readonly<{ children: ReactNode }>;

export function HostFrame({ children, ...held }: Props) {
  const nav = <WorkspaceNav label={AREAS.host_member.eyebrow} links={hostLinks(held)} />;
  return <Workspace nav={nav}>{children}</Workspace>;
}
