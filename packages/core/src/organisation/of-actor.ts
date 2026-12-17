// The organisation a person acts for, when a rule lets them.
import type { Actor, Policy } from "../identity";
import type { TransactionContext } from "../ports";
import type { Organisation } from "./model";
import type { OrganisationRepository } from "./repository";

// Nothing when the person has no organisation, or the rule refuses them it.
export async function organisationOf(
  organisations: Pick<OrganisationRepository, "ofMember">,
  context: TransactionContext,
  actor: Actor,
  may: Policy<Organisation>,
): Promise<Organisation | undefined> {
  const organisation = await organisations.ofMember(context, actor.userId);
  return organisation && may(actor, organisation) ? organisation : undefined;
}

// The same, with what the person's organisation reaches of the records kept for
// it: its placements, and the applications to them.
export async function hostReach(
  organisations: Pick<OrganisationRepository, "ofMember">,
  context: TransactionContext,
  actor: Actor,
  may: Policy<Organisation>,
) {
  const organisation = await organisationOf(organisations, context, actor, may);
  return (
    organisation && {
      organisation,
      scope: { kind: "host" as const, organisationId: organisation.id },
    }
  );
}
