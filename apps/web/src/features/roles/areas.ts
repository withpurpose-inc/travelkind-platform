// Each role's area of the app: where it starts and what it is called (docs/04,
// "Adding a role"). A new role fails the build until it has one.
import type { Role } from "@travelkind/core";
import { conditionsCopy } from "@/features/conditions/copy";
import { directoryCopy } from "@/features/directory/copy";
import { invitationsCopy } from "@/features/invitations/copy";
import { routes } from "@/features/site/routes";
import { wordingCopy } from "@/features/wording/copy";
import { rolesCopy } from "./copy";

type Area = Readonly<{ home: string; name: string; eyebrow: string; title: string }>;

// The pages of an area that its start page leads to, until its dashboard does.
export const AREA_PAGES: Partial<
  Record<Role, ReadonlyArray<Readonly<{ href: string; label: string }>>>
> = {
  admin: [
    { href: routes.adminUsers, label: invitationsCopy.link },
    { href: routes.adminOrganisations, label: directoryCopy.organisations.link },
    { href: routes.adminNotifications, label: directoryCopy.notifications.link },
    { href: routes.adminConditions, label: conditionsCopy.admin.link },
    { href: routes.adminFormWording, label: wordingCopy.link },
  ],
};

export const AREAS: Readonly<Record<Role, Area>> = {
  volunteer: { home: routes.volunteer, ...rolesCopy.areas.volunteer },
  host_member: { home: routes.host, ...rolesCopy.areas.host_member },
  admin: { home: routes.admin, ...rolesCopy.areas.admin },
};
