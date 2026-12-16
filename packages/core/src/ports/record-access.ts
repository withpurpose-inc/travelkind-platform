// What reading and changing a record have in common, whatever the record is: who
// may reach it, whether its status allows the change, and whether the person has
// seen it as it now is. Placements and applications each use it.
import { isRecordId } from "./record-id";
import { unlessStale } from "./stale-write";
import type { Transaction, TransactionContext } from "./transaction";

// Which record, as it was shown.
export type ShownRecord = Readonly<{ id: string; recordVersion: number }>;

export type Refusal =
  | Readonly<{ outcome: "denied" }>
  // No such record, or none that this person reaches.
  | Readonly<{ outcome: "none" }>
  // It has changed since it was shown.
  | Readonly<{ outcome: "stale" }>
  // Its status does not allow this.
  | Readonly<{ outcome: "locked" }>;

// How far a person reaches, as a rule says it: nothing when they may not.
type Reach<Who, Within> = (
  context: TransactionContext,
  actor: Who,
) => Promise<Within | undefined> | Within | undefined;

// Nothing for someone who may not: an empty answer would read as "none yet".
export function readWithin<Who, Within, Result>(
  transaction: Transaction,
  actor: Who | undefined,
  reach: Reach<Who, Within>,
  work: (context: TransactionContext, within: Within) => Promise<Result>,
): Promise<Result | undefined> {
  if (!actor) return Promise.resolve(undefined);
  return transaction.run(async (context) => {
    const within = await reach(context, actor);
    return within && work(context, within);
  });
}

// What a use case asks to have done to one record: by whom and in which role,
// which action, as the record was shown, and what to do once it is found.
export type ChangeRequest<Who, Within, Role extends string, Action, Making, Result> = Readonly<{
  actor: Who | undefined;
  role: Role;
  action: Action;
  shown: ShownRecord;
  within: Reach<Who, Within>;
  make: (making: Making) => Promise<Result>;
}>;

type Held = Readonly<{ version: number; status: string }>;

type Store<Who, Within, Record extends Held, Change> = Readonly<{
  transaction: Transaction;
  find: (context: TransactionContext, within: Within, id: string) => Promise<Record | undefined>;
  update: (
    context: TransactionContext,
    read: Record,
    change: Change & Readonly<{ status: Record["status"] }>,
  ) => Promise<Record>;
  // Told of every write, to keep what it must of it.
  moved: (
    context: TransactionContext,
    move: Readonly<{ actor: Who; record: Record; from: Record["status"] }>,
  ) => Promise<void>;
}>;

export type Making<Who, Record, Change> = Readonly<{
  context: TransactionContext;
  // As it was found.
  record: Record;
  actor: Who;
  // Writes the change, with the status the action leads to, and records the move.
  write: (change?: Change) => Promise<Record>;
}>;

type Request<Who, Within, Record extends Held, Action, Change, Result> = Readonly<{
  actor: Who | undefined;
  shown: ShownRecord;
  action: Action;
  within: Reach<Who, Within>;
  // The status the action leads to: none when this record can't take it.
  statusAfter: (record: Record, action: Action) => Record["status"] | undefined;
  make: (making: Making<Who, Record, Change>) => Promise<Result>;
}>;

export async function changeRecord<Who, Within, Record extends Held, Change, Action, Result>(
  { transaction, find, update, moved }: Store<Who, Within, Record, Change>,
  {
    actor,
    shown,
    action,
    within,
    statusAfter,
    make,
  }: Request<Who, Within, Record, Action, Change, Result>,
): Promise<Result | Refusal> {
  if (!actor) return { outcome: "denied" };
  return unlessStale(
    transaction.run<Result | Refusal>(async (context) => {
      const reach = await within(context, actor);
      if (!reach) return { outcome: "denied" };
      const found = isRecordId(shown.id) ? await find(context, reach, shown.id) : undefined;
      if (!found) return { outcome: "none" };
      // Before the version: what can't be changed at all is said to be so, and
      // not offered to be checked and sent again.
      const status = statusAfter(found, action);
      if (!status) return { outcome: "locked" };
      if (found.version !== shown.recordVersion) return { outcome: "stale" };
      const write = async (change?: Change) => {
        const record = await update(context, found, { ...change, status } as Change &
          Readonly<{ status: Record["status"] }>);
        await moved(context, { actor, record, from: found.status });
        return record;
      };
      return make({ context, record: found, actor, write });
    }),
  );
}
