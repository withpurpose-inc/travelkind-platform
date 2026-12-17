// Which applications the person asking reaches: as a Volunteer, a Host or an Admin.
import type { Actor } from "../identity";
import { hostReach, type Organisation, type OrganisationRepository } from "../organisation";
import type { TransactionContext } from "../ports";
import { mayApply, mayReviewApplications } from "./policy";
import type { AdminScope, ApplicationScope, HostScope } from "./repository";

export type Organisations = Pick<OrganisationRepository, "ofMember">;

export type Within = Readonly<{ scope: ApplicationScope }>;
export type AdminWithin = Readonly<{ scope: AdminScope }>;
export type HostWithin = Readonly<{ scope: HostScope; organisation: Organisation }>;

// A Host member who is also a Volunteer does not apply to their own placements.
export const isOwnPlacement = async (
  organisations: Organisations,
  context: TransactionContext,
  actor: Actor,
  organisationId: string,
): Promise<boolean> => (await organisations.ofMember(context, actor.userId))?.id === organisationId;

export const asVolunteer = (actor: Actor): Within | undefined =>
  mayApply(actor, undefined) ? { scope: { kind: "volunteer", userId: actor.userId } } : undefined;

export { hostReach as asHost };

export const asAdmin = (actor: Actor): AdminWithin | undefined =>
  mayReviewApplications(actor, undefined) ? { scope: { kind: "admin" } } : undefined;
