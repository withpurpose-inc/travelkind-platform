// What every change to a placement goes through: may this person, does its
// status allow it, and was it the placement as it now is.
import type { AuditLog } from "../audit";
import type { Actor, Role } from "../identity";
import {
  changeRecord,
  type ChangeRequest,
  type Refusal,
  type ShownRecord,
  type Transaction,
  type TransactionContext,
} from "../ports";
import { recordPlacement } from "./history";
import type { Placement, PlacementChange } from "./model";
import type { PlacementRepository } from "./repository";
import { isLive, statusAfter, type PlacementAction } from "./state";
import type { Within } from "./within";

export type PlacementRefusal = Refusal;

export type ChangeDependencies = Readonly<{
  transaction: Transaction;
  placements: PlacementRepository;
  audit: AuditLog<Role>;
}>;

// Which placement, as it was shown.
export type Shown = ShownRecord;

type Change<Result> = ChangeRequest<Actor, Within, Role, PlacementAction, Making, Result>;

type Making = Readonly<{
  context: TransactionContext;
  // As it was found.
  placement: Placement;
  actor: Actor;
  // Writes the change, with the status the action leads to, and records a move.
  write: (change?: PlacementChange) => Promise<Placement>;
}>;

export const changePlacement = <Result>(
  { transaction, placements, audit }: ChangeDependencies,
  { role, make, ...request }: Change<Result>,
): Promise<Result | PlacementRefusal> =>
  changeRecord(
    {
      transaction,
      find: (context, { scope }, id) => placements.find(context, scope, id),
      update: (context, read, change) => placements.update(context, read, change),
      moved: (context, { actor, record, from }) =>
        recordPlacement(audit, context, {
          by: { actorRole: role, actorUserId: actor.userId },
          placement: record,
          from,
        }),
    },
    {
      ...request,
      // A live placement can be taken down whatever its revision has reached.
      statusAfter: (placement, action) => statusAfter(placement.status, action, isLive(placement)),
      make: ({ record, ...making }) => make({ ...making, placement: record }),
    },
  );
