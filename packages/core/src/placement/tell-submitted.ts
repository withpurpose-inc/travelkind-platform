// Telling the Host who submitted a placement, and every Admin, that it is
// awaiting review (docs/05, `placement.submitted`).
import type { Role, User, UserRepository } from "../identity";
import { purposeFor, queueNotification, type NotificationRepository } from "../notification";
import type { JobQueue, TransactionContext } from "../ports";

const EVENT = "placement.submitted";

// Where each message leads. The web app's to say.
export type SubmittedLinks = Readonly<{ host_member: string; admin: string }>;

type Dependencies = Readonly<{
  users: Pick<UserRepository, "find" | "holding">;
  notifications: Pick<NotificationRepository<Role>, "add">;
  jobs: JobQueue;
}>;

export type Submitting = Readonly<{
  submissionId: string;
  userId: string;
  links: SubmittedLinks;
}>;

export function tellSubmitted({ users, notifications, jobs }: Dependencies) {
  return async (context: TransactionContext, { submissionId, userId, links }: Submitting) => {
    const send = (role: keyof SubmittedLinks, user: User) =>
      queueNotification({ notifications, jobs }, context, {
        eventType: EVENT,
        templateKey: EVENT,
        // Once for each submission, so a resubmission is told of again.
        dedupeKey: `${EVENT}:${submissionId}:${role}:${user.id}`,
        role,
        purpose: purposeFor(EVENT, role),
        recipientEmail: user.email,
        recipientUserId: user.id,
        data: { link: links[role] },
      });
    const host = await users.find(context, userId);
    if (host) await send("host_member", host);
    for (const admin of await users.holding(context, "admin")) await send("admin", admin);
  };
}
