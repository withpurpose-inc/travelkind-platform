// What every change to a placement goes through: may this person, does its
// status allow it, and was it the placement as it now is.
import type { AuditLog } from "../audit";
import type { Actor, Role } from "../identity";
import { unlessStale, type Transaction, type TransactionContext, isRecordId } from "../ports";
import { recordPlacement } from "./history";
import type { Placement, PlacementChange } from "./model";
import type { PlacementRepository } from "./repository";
import { isLive, statusAfter, type PlacementAction } from "./state";
import type { Within } from "./within";

export type PlacementRefusal =
  | Readonly<{ outcome: "denied" }>
  // No such placement, or none that this person reaches.
  | Readonly<{ outcome: "none" }>
  // It has changed since it was shown.
  | Readonly<{ outcome: "stale" }>
  // Its status does not allow this.
  | Readonly<{ outcome: "locked" }>;

export type ChangeDependencies = Readonly<{
  transaction: Transaction;
  placements: PlacementRepository;
  audit: AuditLog<Role>;
}>;

// Which placement, as it was shown.
export type Shown = Readonly<{ id: string; recordVersion: number }>;

type Change<Result> = Readonly<{
  actor: Actor | undefined;
  role: Role;
  action: PlacementAction;
  shown: Shown;
  within: (
    context: TransactionContext,
    actor: Actor,
  ) => Promise<Within | undefined> | Within | undefined;
  make: (making: Making) => Promise<Result>;
}>;

type Making = Readonly<{
  context: TransactionContext;
  // As it was found.
  placement: Placement;
  actor: Actor;
  // Writes the change, with the status the action leads to, and records a move.
  write: (change?: PlacementChange) => Promise<Placement>;
}>;

export async function changePlacement<Result>(
  { transaction, placements, audit }: ChangeDependencies,
  { actor, role, action, shown, within, make }: Change<Result>,
): Promise<Result | PlacementRefusal> {
  if (!actor) return { outcome: "denied" };
  return unlessStale(
    transaction.run<Result | PlacementRefusal>(async (context) => {
      const reach = await within(context, actor);
      if (!reach) return { outcome: "denied" };
      const found = isRecordId(shown.id)
        ? await placements.find(context, reach.scope, shown.id)
        : undefined;
      if (!found) return { outcome: "none" };
      // Before the version: what can't be changed at all is said to be so, and
      // not offered to be checked and sent again.
      const status = statusAfter(found.status, action, isLive(found));
      if (!status) return { outcome: "locked" };
      if (found.version !== shown.recordVersion) return { outcome: "stale" };
      const write = async (change?: PlacementChange) => {
        const placement = await placements.update(context, found, { ...change, status });
        const by = { actorRole: role, actorUserId: actor.userId };
        await recordPlacement(audit, context, { by, placement, from: found.status });
        return placement;
      };
      return make({ context, placement: found, actor, write });
    }),
  );
}
