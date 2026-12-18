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
  volunteerApplications: "/volunteer/applications",
  // One of their applications, by the ID that stands for `[id]`.
  volunteerApplication: "/volunteer/applications/[id]",
  host: "/host",
  admin: "/admin",
  adminUsers: "/admin/users",
  adminOrganisations: "/admin/organisations",
  // One organisation, by the ID that stands for `[id]`.
  adminOrganisation: "/admin/organisations/[id]",
  adminPlacements: "/admin/placements",
  // One placement, by the ID that stands for `[id]`.
  adminPlacement: "/admin/placements/[id]",
  adminApplications: "/admin/applications",
  // One application that was sent, by the ID that stands for `[id]`.
  adminApplication: "/admin/applications/[id]",
  adminNotifications: "/admin/notifications",
  adminConditions: "/admin/settings/conditions",
  adminFees: "/admin/settings/fees",
  adminTaxonomy: "/admin/settings/taxonomy",
  adminFormWording: "/admin/settings/content/organisation",
  adminPlacementWording: "/admin/settings/content/placement",
  adminApplicationWording: "/admin/settings/content/application",
  // One published placement, by the address that stands for `[slug]`.
  placement: "/placements/[slug]",
  // Applying to it, and looking the application over before it is sent.
  placementApply: "/placements/[slug]/apply",
  placementApplyReview: "/placements/[slug]/apply/review",
  hostApplications: "/host/applications",
  // One application, by the ID that stands for `[id]`.
  hostApplication: "/host/applications/[id]",
  hostPlacements: "/host/placements",
  // One placement, by the ID that stands for `[id]`.
  hostPlacement: "/host/placements/[id]",
  hostPlacementEdit: "/host/placements/[id]/edit",
  hostPlacementPreview: "/host/placements/[id]/preview",
  hostOrganisation: "/host/organisation",
  hostSign: "/host/organisation/sign",
  hostReview: "/host/organisation/review",
  contact: "/contact",
  terms: "/terms",
  privacy: "/privacy",
} as const;

const withId = (route: string) => (id: string) => route.replace("[id]", id);

// One application, as Admin reads it.
export const adminApplicationAt = withId(routes.adminApplication);

// The address of one organisation, which Admin reads.
export const organisationAt = withId(routes.adminOrganisation);

// A published placement, as anyone reads it.
const bySlug = (route: string) => (slug: string) =>
  route.replace("[slug]", encodeURIComponent(slug));
export const publicPlacementAt = bySlug(routes.placement);
export const applyAt = bySlug(routes.placementApply);
export const applyReviewAt = bySlug(routes.placementApplyReview);

// One of a Volunteer's own applications.
export const volunteerApplicationAt = withId(routes.volunteerApplication);

// An application to one of a Host's placements, and those to one placement.
export const hostApplicationAt = withId(routes.hostApplication);
export const hostApplicationsFor = (placementId: string) =>
  `${routes.hostApplications}?placement=${encodeURIComponent(placementId)}`;

// A placement's status, its editor and what a volunteer would see of it.
export const placementAt = withId(routes.hostPlacement);
// The same placement as Admin reviews it.
export const reviewAt = withId(routes.adminPlacement);
export const placementEditAt = withId(routes.hostPlacementEdit);
export const placementPreviewAt = withId(routes.hostPlacementPreview);

// Where Host sign-up begins: the sign-up page with the Host role chosen.
export const hostSignUp = `${routes.signUp}?role=host`;

export const homeSections = { howItWorks: "how-it-works", about: "about" } as const;
export const MAIN_ID = "main";

const { links } = siteCopy;

// The links every visitor has. A visitor who is not signed in is offered signing in
// after them; on the public pages, which one signed in sees too, the header does
// that (roles/public-account.tsx).
export const publicLinks: ReadonlyArray<NavItem> = [
  { href: routes.placements, label: links.placements },
  { href: `${routes.home}#${homeSections.howItWorks}`, label: links.howItWorks },
  { href: `${routes.home}#${homeSections.about}`, label: links.about },
  { href: routes.forHosts, label: links.forHosts },
];

export const headerLinks: ReadonlyArray<NavItem> = [
  ...publicLinks,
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
