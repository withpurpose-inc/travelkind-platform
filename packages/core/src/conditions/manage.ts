// Making versions of the conditions, and choosing the current one.
import type { AuditLog } from "../audit";
import type { Actor, Role } from "../identity";
import type { Transaction } from "../ports";
import type { ConditionsVersion } from "./model";
import { mayManageConditions } from "./policy";
import type { ConditionsRepository } from "./repository";

type Dependencies = Readonly<{
  transaction: Transaction;
  conditions: ConditionsRepository;
  audit: AuditLog<Role>;
}>;

const written = (text: string) => /\S/.test(text);

export type Made =
  | Readonly<{ outcome: "made"; version: ConditionsVersion }>
  // A label and words are both needed.
  | Readonly<{ outcome: "invalid" }>
  | Readonly<{ outcome: "denied" }>;

export type Chosen = Readonly<{ outcome: "chosen" | "none" | "denied" }>;

export type ConditionsList =
  | Readonly<{ outcome: "listed"; versions: ReadonlyArray<ConditionsVersion> }>
  | Readonly<{ outcome: "denied" }>;

// Whether Hosts have anything to sign: only the current version can be signed.
export type CurrentConditions =
  | Readonly<{ outcome: "current"; version: ConditionsVersion }>
  | Readonly<{ outcome: "none" | "denied" }>;

export function manageConditions({ transaction, conditions, audit }: Dependencies) {
  const by = (actor: Actor) => ({ actorRole: "admin", actorUserId: actor.userId }) as const;
  return {
    async make(
      actor: Actor | undefined,
      draft: { label: string; body: string; isCurrent: boolean },
    ): Promise<Made> {
      if (!actor || !mayManageConditions(actor, undefined)) return { outcome: "denied" };
      const label = draft.label.trim();
      if (!written(label) || !written(draft.body)) return { outcome: "invalid" };
      return transaction.run(async (context) => {
        const version = await conditions.add(context, { ...draft, label });
        await audit.record(context, {
          ...by(actor),
          action: "conditions.created",
          entityType: "conditions_version",
          entityId: version.id,
          after: { isCurrent: version.isCurrent },
        });
        return { outcome: "made", version };
      });
    },
    async choose(actor: Actor | undefined, id: string): Promise<Chosen> {
      if (!actor || !mayManageConditions(actor, undefined)) return { outcome: "denied" };
      return transaction.run(async (context): Promise<Chosen> => {
        if (!(await conditions.makeCurrent(context, id))) return { outcome: "none" };
        await audit.record(context, {
          ...by(actor),
          action: "conditions.made_current",
          entityType: "conditions_version",
          entityId: id,
        });
        return { outcome: "chosen" };
      });
    },
    async current(actor: Actor | undefined): Promise<CurrentConditions> {
      if (!actor || !mayManageConditions(actor, undefined)) return { outcome: "denied" };
      const version = await transaction.run((context) => conditions.current(context));
      return version ? { outcome: "current", version } : { outcome: "none" };
    },
    async list(actor: Actor | undefined): Promise<ConditionsList> {
      if (!actor || !mayManageConditions(actor, undefined)) return { outcome: "denied" };
      const versions = await transaction.run((context) => conditions.list(context));
      return { outcome: "listed", versions };
    },
  };
}
