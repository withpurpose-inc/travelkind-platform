// What every change to an application goes through: may this person, does its
// status allow it, and was it the application as it now is.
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
import { recordApplication } from "./history";
import type { Application, ApplicationChange } from "./model";
import type { ApplicationRepository } from "./repository";
import { statusAfter, type ApplicationAction } from "./state";
import type { Within } from "./within";

export type ApplicationRefusal = Refusal;

export type ChangeDependencies = Readonly<{
  transaction: Transaction;
  applications: ApplicationRepository;
  audit: AuditLog<Role>;
  // Left out, the time it is.
  now?: () => Date;
}>;

// Which application, as it was shown.
export type Shown = ShownRecord;

type Change<Result> = ChangeRequest<Actor, Within, Role, ApplicationAction, Making, Result>;

type Making = Readonly<{
  context: TransactionContext;
  // As it was found.
  application: Application;
  actor: Actor;
  // Writes the change, with the status the action leads to, and records a move.
  write: (change?: ApplicationChange) => Promise<Application>;
}>;

export const changeApplication = <Result>(
  { transaction, applications, audit }: ChangeDependencies,
  { role, make, ...request }: Change<Result>,
): Promise<Result | ApplicationRefusal> =>
  changeRecord(
    {
      transaction,
      find: (context, { scope }, id) => applications.find(context, scope, id),
      update: (context, read, change) => applications.update(context, read, change),
      moved: (context, { actor, record, from }) =>
        recordApplication(audit, context, {
          by: { actorRole: role, actorUserId: actor.userId },
          application: record,
          from,
        }),
    },
    {
      ...request,
      statusAfter: (application, action) => statusAfter(application.status, action),
      make: ({ record, ...making }) => make({ ...making, application: record }),
    },
  );
