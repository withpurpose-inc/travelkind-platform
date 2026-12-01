// Each role's area of the app: where it starts and what it is called (docs/04,
// "Adding a role"). A new role fails the build until it has one.
import type { Role } from "@travelkind/core";
import { routes } from "@/features/site/routes";
import { rolesCopy } from "./copy";

type Area = Readonly<{ home: string; name: string; eyebrow: string; title: string }>;

export const AREAS: Readonly<Record<Role, Area>> = {
  volunteer: { home: routes.volunteer, ...rolesCopy.areas.volunteer },
  host_member: { home: routes.host, ...rolesCopy.areas.host_member },
  admin: { home: routes.admin, ...rolesCopy.areas.admin },
};
