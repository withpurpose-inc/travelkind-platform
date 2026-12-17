// The pages of a Host's workspace. The review is offered once there is
// something saved to review, and placements once there can be any.
import { candidatesCopy } from "@/features/candidates/copy";
import { placementsCopy } from "@/features/placements/copy";
import { routes } from "@/features/site/routes";
import { hostCopy } from "./copy";

const { links } = hostCopy;

type Held = Readonly<{
  // Whether any details are saved.
  saved: boolean;
  // How many placements there are: left out when there can be none.
  placements?: number;
  // How many applications wait on the Host: left out when there can be none.
  awaiting?: number;
}>;

export const hostLinks = ({ saved, placements, awaiting }: Held) => [
  { href: routes.host, label: links.overview },
  { href: routes.hostOrganisation, label: links.details },
  ...(saved ? [{ href: routes.hostReview, label: links.review }] : []),
  ...(placements === undefined
    ? []
    : [{ href: routes.hostPlacements, label: placementsCopy.link, count: placements }]),
  ...(awaiting === undefined
    ? []
    : [{ href: routes.hostApplications, label: candidatesCopy.link, count: awaiting }]),
];
