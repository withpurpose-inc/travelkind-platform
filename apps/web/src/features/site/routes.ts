// The pages' addresses, and the public pages' navigation built from them.
import type { NavItem } from "@/ui/site-nav";
import { siteCopy } from "./copy";

export const routes = {
  home: "/",
  placements: "/placements",
  forHosts: "/for-hosts",
  signIn: "/sign-in",
  signUp: "/sign-up",
  enterCode: "/enter-code",
  secondStep: "/second-step",
  acceptInvite: "/accept-invite",
  // A signed-in person's own details, whatever their roles.
  account: "/account",
  // Each role's own area (docs/04).
  volunteer: "/volunteer",
  host: "/host",
  admin: "/admin",
  adminUsers: "/admin/users",
  adminOrganisations: "/admin/organisations",
  // One organisation, by the ID that stands for `[id]`.
  adminOrganisation: "/admin/organisations/[id]",
  adminNotifications: "/admin/notifications",
  adminConditions: "/admin/settings/conditions",
  adminFormWording: "/admin/settings/content/organisation",
  hostPlacements: "/host/placements",
  // One placement, by the ID that stands for `[id]`.
  hostPlacementEdit: "/host/placements/[id]/edit",
  hostOrganisation: "/host/organisation",
  hostSign: "/host/organisation/sign",
  hostReview: "/host/organisation/review",
  contact: "/contact",
  terms: "/terms",
  privacy: "/privacy",
} as const;

// The address of one organisation, which Admin reads.
export const organisationAt = (id: string) => routes.adminOrganisation.replace("[id]", id);

export const placementEditAt = (id: string) => routes.hostPlacementEdit.replace("[id]", id);

// Where Host sign-up begins: the sign-up page with the Host role chosen.
export const hostSignUp = `${routes.signUp}?role=host`;

export const homeSections = { howItWorks: "how-it-works", about: "about" } as const;
export const MAIN_ID = "main";

const { links } = siteCopy;

export const headerLinks: ReadonlyArray<NavItem> = [
  { href: routes.placements, label: links.placements },
  { href: `${routes.home}#${homeSections.howItWorks}`, label: links.howItWorks },
  { href: `${routes.home}#${homeSections.about}`, label: links.about },
  { href: routes.forHosts, label: links.forHosts },
  { href: routes.signIn, label: links.signIn, emphasis: true },
];

export const footerLinks: ReadonlyArray<NavItem> = [
  { href: routes.home, label: links.home },
  { href: routes.signIn, label: links.signIn },
  { href: routes.forHosts, label: links.forHosts },
  { href: routes.contact, label: links.contact },
  { href: routes.terms, label: links.terms },
  { href: routes.privacy, label: links.privacy },
];
