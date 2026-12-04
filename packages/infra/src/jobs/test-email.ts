// A message sent to show that email is delivered: a notification and its job,
// saved together like any other (docs/07, M0).
import {
  purposeFor,
  queueNotification,
  type JobQueue,
  type NotificationRepository,
  type Role,
  type Transaction,
} from "@travelkind/core";
import { assertRecipient } from "../adapters/email/recipient";

const EVENT = "system.test_email";
const ROLE = "admin";

type Dependencies = Readonly<{
  transaction: Transaction;
  notifications: Pick<NotificationRepository<Role>, "add">;
  jobs: JobQueue;
}>;

export async function queueTestEmail(
  { transaction, ...saving }: Dependencies,
  to: string,
): Promise<void> {
  // Refused now, rather than saved, and failed later with nothing said to whoever
  // asked.
  assertRecipient(to);
  await transaction.run((context) =>
    queueNotification(saving, context, {
      eventType: EVENT,
      recipientEmail: to,
      role: ROLE,
      templateKey: EVENT,
      data: {},
      purpose: purposeFor(EVENT, ROLE),
    }),
  );
}
