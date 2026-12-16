// Which placements the person asking reaches, as a Host or as an Admin.
import type { Actor, Policy } from "../identity";
import { organisationOf, type Organisation, type OrganisationRepository } from "../organisation";
import type { TransactionContext } from "../ports";
import { mayReviewPlacements } from "./policy";
import type { PlacementScope } from "./repository";

export type Organisations = Pick<OrganisationRepository, "ofMember" | "findMany">;

export type Within = Readonly<{ scope: PlacementScope }>;

type HostWithin = Within & Readonly<{ organisation: Organisation }>;

// Nothing when the person has no organisation, or the rule refuses them.
export async function asHost(
  organisations: Organisations,
  context: TransactionContext,
  actor: Actor,
  may: Policy<Organisation>,
): Promise<HostWithin | undefined> {
  const organisation = await organisationOf(organisations, context, actor, may);
  return organisation && { organisation, scope: { kind: "host", organisationId: organisation.id } };
}

export const asAdmin = (actor: Actor): Within | undefined =>
  mayReviewPlacements(actor) ? { scope: { kind: "admin" } } : undefined;
