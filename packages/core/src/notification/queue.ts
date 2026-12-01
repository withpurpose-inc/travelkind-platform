// Saves a message and the job that sends it, both as part of the change that
// causes it (docs/05).
import type { JobQueue, TransactionContext } from "../ports";
import type { NotificationDraft } from "./model";
import type { NotificationRepository } from "./repository";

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
