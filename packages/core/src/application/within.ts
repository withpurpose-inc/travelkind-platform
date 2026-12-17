// Which applications the person asking reaches: as a Volunteer, a Host or an Admin.
import type { Actor, Policy } from "../identity";
import { organisationOf, type Organisation, type OrganisationRepository } from "../organisation";
import type { TransactionContext } from "../ports";
import { mayApply, mayReviewApplications } from "./policy";
import type { AdminScope, ApplicationScope } from "./repository";

export type Organisations = Pick<OrganisationRepository, "ofMember">;

export type Within = Readonly<{ scope: ApplicationScope }>;

// A Host member who is also a Volunteer does not apply to their own placements.
export const isOwnPlacement = async (
  organisations: Organisations,
  context: TransactionContext,
  actor: Actor,
  organisationId: string,
): Promise<boolean> => (await organisations.ofMember(context, actor.userId))?.id === organisationId;

export const asVolunteer = (actor: Actor): Within | undefined =>
  mayApply(actor, undefined) ? { scope: { kind: "volunteer", userId: actor.userId } } : undefined;

export async function asHost(
  organisations: Organisations,
  context: TransactionContext,
  actor: Actor,
  may: Policy<Organisation>,
): Promise<Within | undefined> {
  const organisation = await organisationOf(organisations, context, actor, may);
  return organisation && { scope: { kind: "host", organisationId: organisation.id } };
}

export const asAdmin = (actor: Actor): Readonly<{ scope: AdminScope }> | undefined =>
  mayReviewApplications(actor, undefined) ? { scope: { kind: "admin" } } : undefined;
