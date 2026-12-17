// Saves a message and the job that sends it, both as part of the change that
// causes it (docs/05).
import type { JobQueue, TransactionContext } from "../ports";
import type { NotificationDraft } from "./model";
import type { NotificationRepository } from "./repository";
import { purposeFor, type NotificationEvent } from "./rules";

type Dependencies<Role extends string> = Readonly<{
  notifications: Pick<NotificationRepository<Role>, "add">;
  jobs: JobQueue;
}>;

export async function queueNotification<Role extends string>(
  { notifications, jobs }: Dependencies<Role>,
  context: TransactionContext,
  draft: NotificationDraft<Role>,
): Promise<void> {
  const notificationId = await notifications.add(context, draft);
  if (notificationId) await jobs.enqueue(context, "email.send", { notificationId });
}

type ToUser<Role extends string> = Readonly<{
  event: NotificationEvent;
  role: Role;
  to: Readonly<{ id: string; email: string }>;
  dedupeKey: string;
  data: NotificationDraft<Role>["data"];
}>;

// Queues an event's message to someone with an account. Its template is named for
// the event, and what is asked of them is the recipient rule's to say.
export const queueToUser = <Role extends string>(
  dependencies: Dependencies<Role>,
  context: TransactionContext,
  { event, role, to, dedupeKey, data }: ToUser<Role>,
): Promise<void> =>
  queueNotification(dependencies, context, {
    eventType: event,
    templateKey: event,
    dedupeKey,
    role,
    purpose: purposeFor(event, role),
    recipientEmail: to.email,
    recipientUserId: to.id,
    data,
  });
