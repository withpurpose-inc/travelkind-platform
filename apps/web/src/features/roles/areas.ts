// Each role's area of the app: where it starts and what it is called (docs/04,
// "Adding a role"). A new role fails the build until it has one.
import type { Role } from "@travelkind/core";
import { adminCopy } from "@/features/admin/copy";
import { hostCopy } from "@/features/host/copy";
import { routes } from "@/features/site/routes";
import { volunteerCopy } from "@/features/volunteer/copy";
import { rolesCopy } from "./copy";

type Area = Readonly<{
  home: string;
  name: string;
  eyebrow: string;
  // What the start page is called, in the browser's tab and in links to it.
  title: string;
  // What it says at its top.
  heading: string;
}>;

const { volunteer, host_member, admin } = rolesCopy.areas;

export const AREAS: Readonly<Record<Role, Area>> = {
  volunteer: { home: routes.volunteer, ...volunteer, heading: volunteerCopy.heading },
  host_member: { home: routes.host, ...host_member, heading: hostCopy.heading },
  admin: { home: routes.admin, ...admin, heading: adminCopy.title },
};
