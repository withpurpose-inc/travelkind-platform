// Telling the Host who submitted a placement what TravelKind decided of it
// (docs/05, `placement.changes_requested` and `placement.published`).
import type { Role, UserRepository } from "../identity";
import { queueToUser, type NotificationRepository } from "../notification";
import type { JobQueue, TransactionContext } from "../ports";

type Dependencies = Readonly<{
  users: Pick<UserRepository, "find">;
  notifications: Pick<NotificationRepository<Role>, "add">;
  jobs: JobQueue;
}>;

export type Decided = Readonly<{
  submissionId: string;
  // Who submitted it.
  userId: string;
  // Where the message leads: the placement's status page, or its public page.
  link: string;
}>;

type Event = "placement.changes_requested" | "placement.published";

const telling =
  (EVENT: Event) =>
  ({ users, notifications, jobs }: Dependencies) =>
  async (context: TransactionContext, { submissionId, userId, link }: Decided) => {
    const host = await users.find(context, userId);
    if (!host) return;
    await queueToUser({ notifications, jobs }, context, {
      event: EVENT,
      role: "host_member",
      to: host,
      // Once for each submission, which is decided once.
      dedupeKey: `${EVENT}:${submissionId}`,
      data: { link },
    });
  };

export const tellChangesRequested = telling("placement.changes_requested");
export const tellPublished = telling("placement.published");
