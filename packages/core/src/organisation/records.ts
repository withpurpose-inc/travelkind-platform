// What a Host is shown of the signing: the signature, and the conditions to sign.
import type { ConditionsRepository, ConditionsVersion } from "../conditions";
import type { Actor } from "../identity";
import type { Transaction } from "../ports";
import type { Agreement, AgreementRepository } from "./agreement";
import { mayEditDetails } from "./policy";
import type { OrganisationRepository } from "./repository";

type Dependencies = Readonly<{
  transaction: Transaction;
  organisations: OrganisationRepository;
  agreements: AgreementRepository;
  conditions: ConditionsRepository;
}>;

export function signingRecords({
  transaction,
  organisations,
  agreements,
  conditions,
}: Dependencies) {
  // Only for a member of the organisation, who may change its details.
  const ofMember = async <Found>(
    actor: Actor | undefined,
    read: (id: string, context: Parameters<Parameters<Transaction["run"]>[0]>[0]) => Promise<Found>,
  ): Promise<Found | undefined> => {
    if (!actor) return undefined;
    return transaction.run(async (context) => {
      const own = await organisations.ofMember(context, actor.userId);
      return own && mayEditDetails(actor, own) ? read(own.id, context) : undefined;
    });
  };
  return {
    // The latest signature of the person's organisation.
    signature: (actor: Actor | undefined): Promise<Agreement | undefined> =>
      ofMember(actor, (id, context) => agreements.latest(context, id)).then((found) => found),
    // The version a Host is asked to sign, where there is one.
    toSign: (actor: Actor | undefined): Promise<ConditionsVersion | undefined> =>
      ofMember(actor, (_, context) => conditions.current(context)).then((found) => found),
  };
}
