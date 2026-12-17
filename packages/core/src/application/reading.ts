// What every read of applications shares: asking only as far as the person may,
// and finding one only where the scope reaches it.
import type { Actor, UserRepository } from "../identity";
import {
  isRecordId,
  pageQuery,
  readWithin,
  toPage,
  type Page,
  type Transaction,
  type TransactionContext,
} from "../ports";
import type { Application } from "./model";
import type { ApplicationRepository } from "./repository";
import type { ApplicationStatus } from "./state";
import type { Within } from "./within";

export type ReadingDependencies = Readonly<{
  transaction: Transaction;
  applications: ApplicationRepository;
  users: Pick<UserRepository, "find">;
}>;

// How to reach the Volunteer.
export type Contact = Readonly<{ email: string }>;

export type Which = Readonly<{ statuses?: ReadonlyArray<ApplicationStatus>; placementId?: string }>;

// Who the person is asking as, and so what they reach: nothing if they may not.
export type ReachAs<Reached extends Within = Within> = (
  context: TransactionContext,
  actor: Actor,
) => Promise<Reached | undefined> | Reached | undefined;

export function reading({ transaction, applications, users }: ReadingDependencies) {
  const asking = <Result, Reached extends Within = Within>(
    actor: Actor | undefined,
    reach: ReachAs<Reached>,
    work: (context: TransactionContext, within: Reached, actor: Actor) => Promise<Result>,
  ): Promise<Result | undefined> =>
    readWithin(transaction, actor, reach, (context, within) => work(context, within, actor!));

  return {
    asking,
    find: (context: TransactionContext, { scope }: Within, id: string) =>
      isRecordId(id) ? applications.find(context, scope, id) : Promise.resolve(undefined),
    list: (actor: Actor | undefined, reach: ReachAs, page: number, which: Which = {}) =>
      asking<Page<Application>>(actor, reach, async (context, { scope }) => {
        const rows = await applications.list(context, scope, { ...which, ...pageQuery(page) });
        return toPage(rows, page);
      }),
    count: (actor: Actor | undefined, reach: ReachAs) =>
      asking(actor, reach, (context, { scope }) => applications.countByStatus(context, scope)),
    contactOf: async (
      context: TransactionContext,
      { volunteerId }: Application,
    ): Promise<Contact | undefined> => {
      const user = await users.find(context, volunteerId);
      return user && { email: user.email };
    },
  };
}
