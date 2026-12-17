// Which placements the person asking reaches, as a Host or as an Admin.
import type { Actor } from "../identity";
import { hostReach, type OrganisationRepository } from "../organisation";
import { mayReviewPlacements } from "./policy";
import type { PlacementScope } from "./repository";

export type Organisations = Pick<OrganisationRepository, "ofMember" | "findMany">;

export type Within = Readonly<{ scope: PlacementScope }>;

export { hostReach as asHost };

export const asAdmin = (actor: Actor): Within | undefined =>
  mayReviewPlacements(actor) ? { scope: { kind: "admin" } } : undefined;
