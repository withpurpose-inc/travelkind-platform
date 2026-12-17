// A Volunteer's workspace page, with the links down its side.
import type { ReactNode } from "react";
import { myApplicationsCopy } from "@/features/my-applications/copy";
import { AREAS } from "@/features/roles/areas";
import { savedCopy } from "@/features/saved/copy";
import { routes } from "@/features/site/routes";
import { Workspace } from "@/ui/workspace/workspace";
import { WorkspaceNav } from "@/ui/workspace/workspace-nav";
import { volunteerCopy } from "./copy";

// The part of the dashboard that lists the saved placements.
export const SAVED_SECTION = "saved";
export const SAVED_HREF = `${routes.volunteer}#${SAVED_SECTION}`;

type Props = Readonly<{
  // How many of each there are, beside its link.
  saved: number;
  applications: number;
  children: ReactNode;
}>;

export function VolunteerFrame({ saved, applications, children }: Props) {
  const { links } = volunteerCopy;
  const nav = (
    <WorkspaceNav
      label={AREAS.volunteer.eyebrow}
      links={[
        { href: routes.volunteer, label: links.overview },
        { href: routes.placements, label: links.find },
        { href: SAVED_HREF, label: savedCopy.section, count: saved },
        {
          href: routes.volunteerApplications,
          label: myApplicationsCopy.title,
          count: applications,
        },
      ]}
    />
  );
  return <Workspace nav={nav}>{children}</Workspace>;
}
