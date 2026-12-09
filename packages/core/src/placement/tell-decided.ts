// Telling the Host who submitted a placement what TravelKind asked to change
// (docs/05, `placement.changes_requested`).
import type { Role, UserRepository } from "../identity";
import { purposeFor, queueNotification, type NotificationRepository } from "../notification";
import type { JobQueue, TransactionContext } from "../ports";

const EVENT = "placement.changes_requested";

type Dependencies = Readonly<{
  users: Pick<UserRepository, "find">;
  notifications: Pick<NotificationRepository<Role>, "add">;
  jobs: JobQueue;
}>;

export type Decided = Readonly<{
  submissionId: string;
  // Who submitted it.
  userId: string;
  // Where the message leads: the placement's status page.
  link: string;
}>;

export function tellChangesRequested({ users, notifications, jobs }: Dependencies) {
  return async (context: TransactionContext, { submissionId, userId, link }: Decided) => {
    const host = await users.find(context, userId);
    if (!host) return;
    await queueNotification({ notifications, jobs }, context, {
      eventType: EVENT,
      templateKey: EVENT,
      // Once for each submission, which is asked for changes once.
      dedupeKey: `${EVENT}:${submissionId}`,
      role: "host_member",
      purpose: purposeFor(EVENT, "host_member"),
      recipientEmail: host.email,
      recipientUserId: host.id,
      data: { link },
    });
  };
}
