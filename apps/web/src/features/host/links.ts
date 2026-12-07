// The pages of a Host's workspace. The review is offered once there is
// something saved to review.
import { routes } from "@/features/site/routes";
import { hostCopy } from "./copy";

const { links } = hostCopy;

export const hostLinks = (saved: boolean) => [
  { href: routes.host, label: links.overview },
  { href: routes.hostOrganisation, label: links.details },
  ...(saved ? [{ href: routes.hostReview, label: links.review }] : []),
];
