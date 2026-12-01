// Reading organisations, each as far as the person may (docs/04).
import { z } from "zod";
import { holdsRole, type Actor } from "../identity";
import type { Transaction, TransactionContext } from "../ports";
import type { Organisation } from "./model";
import { mayCreateOrganisation, mayEditDetails, mayReadOrganisation } from "./policy";
import type { OrganisationRepository, OrganisationScope } from "./repository";

type Dependencies = Readonly<{
  transaction: Transaction;
  organisations: OrganisationRepository;
}>;

export type OwnOrganisation =
  | Readonly<{ outcome: "found"; organisation: Organisation }>
  // A Host member who has not saved any details yet.
  | Readonly<{ outcome: "none" }>
  | Readonly<{ outcome: "denied" }>;

// A Host member's own organisation.
export function ownOrganisation({ transaction, organisations }: Dependencies) {
  return async (actor: Actor | undefined): Promise<OwnOrganisation> => {
    if (!actor) return { outcome: "denied" };
    return transaction.run<OwnOrganisation>(async (context) => {
      const found = await organisations.ofMember(context, actor.userId);
      if (!found) return { outcome: mayCreateOrganisation(actor) ? "none" : "denied" };
      if (!mayEditDetails(actor, found)) return { outcome: "denied" };
      return { outcome: "found", organisation: found };
    });
  };
}

// An organisation by its ID. Nothing is answered for one the person may not see,
// as for one that isn't there.
export function readOrganisation({ transaction, organisations }: Dependencies) {
  async function scopeOf(
    context: TransactionContext,
    actor: Actor,
  ): Promise<OrganisationScope | undefined> {
    if (holdsRole(actor, "admin")) return { kind: "admin" };
    const own = await organisations.ofMember(context, actor.userId);
    return own && { kind: "host", organisationId: own.id };
  }

  return async (actor: Actor | undefined, id: string): Promise<Organisation | undefined> => {
    // An ID comes from an address, which anyone can write.
    if (!actor || !z.guid().safeParse(id).success) return undefined;
    return transaction.run(async (context) => {
      const scope = await scopeOf(context, actor);
      const found = scope && (await organisations.find(context, scope, id));
      return found && mayReadOrganisation(actor, found) ? found : undefined;
    });
  };
}
