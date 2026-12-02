// Telling a Host that the details are complete (docs/05, `organisation.details_completed`).
import type { Role, UserRepository } from "../identity";
import { purposeFor, queueNotification, type NotificationRepository } from "../notification";
import type { JobQueue } from "../ports";
import type { DetailsCompleted } from "./save-details";

type Dependencies = Readonly<{
  users: UserRepository;
  notifications: Pick<NotificationRepository<Role>, "add">;
  jobs: JobQueue;
}>;

const EVENT = "organisation.details_completed";

// Once for an organisation: it is told the first time its details are complete.
export function tellDetailsCompleted({
  users,
  notifications,
  jobs,
}: Dependencies): DetailsCompleted {
  return async (context, actor, organisation, link) => {
    const user = await users.find(context, actor.userId);
    if (!user) return;
    await queueNotification({ notifications, jobs }, context, {
      eventType: EVENT,
      templateKey: EVENT,
      dedupeKey: `${EVENT}:${organisation.id}`,
      role: "host_member",
      purpose: purposeFor(EVENT, "host_member"),
      recipientEmail: user.email,
      recipientUserId: user.id,
      data: { link },
    });
  };
}
