// Telling a Host of something that happened to their organisation (docs/05).
import type { Role, UserRepository } from "../identity";
import { purposeFor, queueNotification, type NotificationRepository } from "../notification";
import type { Actor } from "../identity";
import type { JobQueue, TransactionContext } from "../ports";
import type { Organisation } from "./model";

type Dependencies = Readonly<{
  users: UserRepository;
  notifications: Pick<NotificationRepository<Role>, "add">;
  jobs: JobQueue;
}>;

type Event = "organisation.details_completed" | "host.activated";

// Once for an organisation: the message of the event is queued the first time.
export function tellHost({ users, notifications, jobs }: Dependencies, event: Event) {
  return async (
    context: TransactionContext,
    actor: Actor,
    organisation: Organisation,
    link: string,
  ): Promise<void> => {
    const user = await users.find(context, actor.userId);
    if (!user) return;
    await queueNotification({ notifications, jobs }, context, {
      eventType: event,
      templateKey: event,
      dedupeKey: `${event}:${organisation.id}`,
      role: "host_member",
      purpose: purposeFor(event, "host_member"),
      recipientEmail: user.email,
      recipientUserId: user.id,
      data: { link },
    });
  };
}
