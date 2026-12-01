// Saves a message that signs someone in, and the job that sends it. Its code or
// link is saved with the job alone: never with the message (docs/03 §6).
import type { JobQueue, TransactionContext } from "../ports";
import type { NotificationRepository } from "./repository";
import { purposeFor, type NOTIFICATION_RULES, type SignInEvent } from "./rules";

type Rules = typeof NOTIFICATION_RULES;

export type SignInMessage<Role extends string, Event extends SignInEvent> = Readonly<{
  event: Event;
  role: Role & keyof Rules[Event]["to"];
  recipientEmail: string;
  recipientUserId?: string;
  // The code or link the message carries, under the name its rule gives it.
  secret: Readonly<Record<Rules[Event]["carries"], string>>;
  // From then on the message is no use, and is not sent.
  validUntil: Date;
}>;

type Dependencies<Role extends string> = Readonly<{
  notifications: Pick<NotificationRepository<Role>, "add">;
  jobs: JobQueue;
}>;

export async function queueSignInMessage<Role extends string, Event extends SignInEvent>(
  { notifications, jobs }: Dependencies<Role>,
  context: TransactionContext,
  message: SignInMessage<Role, Event>,
): Promise<void> {
  const { event, role, recipientEmail, recipientUserId, secret, validUntil } = message;
  const notificationId = await notifications.add(context, {
    eventType: event,
    templateKey: event,
    role,
    purpose: purposeFor(event, role),
    recipientEmail,
    recipientUserId,
    data: {},
  });
  if (!notificationId) return;
  const job = { notificationId, secret, validUntil: validUntil.toISOString() };
  await jobs.enqueue(context, "email.auth", job);
}
