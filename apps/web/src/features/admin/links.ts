// The pages of Admin's workspace (docs/04), in the order they are offered. Each
// is named once, in its own feature.
import { adminApplicationsCopy } from "@/features/admin-applications/copy";
import { conditionsCopy } from "@/features/conditions/copy";
import { feesCopy } from "@/features/fees/copy";
import { directoryCopy } from "@/features/directory/copy";
import { reviewCopy } from "@/features/placement-review/copy";
import { invitationsCopy } from "@/features/invitations/copy";
import { routes } from "@/features/site/routes";
import { taxonomyCopy } from "@/features/taxonomy/copy";
import { wordingCopy } from "@/features/wording/copy";
import { adminCopy } from "./copy";

const ORGANISATIONS = {
  href: routes.adminOrganisations,
  label: directoryCopy.organisations.link,
};

export const SETTINGS_LINKS = [
  { href: routes.adminUsers, label: invitationsCopy.link },
  { href: routes.adminConditions, label: conditionsCopy.admin.link },
  { href: routes.adminFees, label: feesCopy.admin.link },
  { href: routes.adminTaxonomy, label: taxonomyCopy.admin.link },
  { href: routes.adminFormWording, label: wordingCopy.forms.organisation_details.link },
  { href: routes.adminPlacementWording, label: wordingCopy.forms.placement.link },
  { href: routes.adminApplicationWording, label: wordingCopy.forms.application.link },
  { href: routes.adminNotifications, label: directoryCopy.notifications.link },
] as const;

// `awaiting` is how many placements are waiting for review: left out, or none,
// nothing is shown by the link.
export const adminLinks = (awaiting?: number) =>
  [
    { href: routes.admin, label: adminCopy.overviewLink },
    ORGANISATIONS,
    { href: routes.adminPlacements, label: reviewCopy.link, count: awaiting },
    { href: routes.adminApplications, label: adminApplicationsCopy.link },
    ...SETTINGS_LINKS,
  ] as const;

export const ADMIN_LINKS = adminLinks();
