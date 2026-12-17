// Telling a Host of something that happened to their organisation (docs/05).
import type { Actor, Role, UserRepository } from "../identity";
import { queueToUser, type NotificationRepository } from "../notification";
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
    await queueToUser({ notifications, jobs }, context, {
      event,
      role: "host_member",
      to: user,
      dedupeKey: `${event}:${organisation.id}`,
      data: { link },
    });
  };
}
