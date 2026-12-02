// The wording of the Host's pages. PROVISIONAL: headings and short names are the
// wireframe's (handoff dist/host/); bracketed text is a placeholder.
import type { OrganisationStatus } from "@travelkind/core";

export const hostCopy = {
  eyebrow: "Host organisation overview",
  statusLabel: "Host status",
  statuses: {
    draft: "Details not complete",
    ready_to_sign: "Ready to sign",
    active: "Active",
  } satisfies Record<OrganisationStatus, string>,
  notStarted: "Onboarding not started",
  nextAction: "Your next action",
  actions: {
    none: {
      title: "Start your organisation application.",
      body: "Tell TravelKind about your organisation, the support you need and your readiness to host volunteers responsibly.",
      link: "Start onboarding",
    },
    draft: {
      title: "Complete organisation details",
      body: "[Some answers are still needed before you can sign the conditions.]",
      link: "Complete organisation details",
    },
    ready_to_sign: {
      title: "Review your organisation details",
      body: "[Your details are complete. Check them, then sign the conditions.]",
      link: "Review organisation details",
    },
    active: {
      title: "Your organisation is active",
      body: "[Placements come next.]",
      link: "Review organisation details",
    },
  },
  profile: {
    title: "Organisation profile",
    name: "Organisation name",
    country: "Country / region",
  },
  newlyRequired: {
    title: "[More details are needed]",
    body: "[The form now asks for answers that yours does not have yet. Please add them.]",
    link: "Complete organisation details",
  },
} as const;

export const organisationCopy = {
  back: "← Host dashboard",
  eyebrow: "Organisation joining",
  title: "Introduce your organisation.",
  intro:
    "Tell us about your organisation, the need you have identified and your readiness to host skilled volunteers.",
  section: (number: number, label: string) => `${String(number).padStart(2, "0")} · ${label}`,
  review: { title: "Review organisation details", edit: "Edit organisation details" },
  next: "[Signing the conditions comes next.]",
} as const;
