// A message sent to show that email is delivered: a notification and its job,
// saved together like any other (docs/07, M0).
import {
  NOTIFICATION_RULES,
  queueNotification,
  type JobQueue,
  type NotificationRepository,
  type Role,
  type Transaction,
} from "@travelkind/core";
import { assertAllowed } from "../adapters/email/allow-list";
import { assertRecipient } from "../adapters/email/recipient";

const EVENT = "system.test_email";
const ROLE = "admin";

type Dependencies = Readonly<{
  transaction: Transaction;
  notifications: NotificationRepository<Role>;
  jobs: JobQueue;
  // None where anyone may be emailed.
  allowedRecipients?: ReadonlyArray<string>;
}>;

export async function queueTestEmail(
  { transaction, allowedRecipients, ...saving }: Dependencies,
  to: string,
): Promise<void> {
  // Refused now, rather than saved, and failed or held back later with nothing
  // said to whoever asked.
  assertRecipient(to);
  if (allowedRecipients) assertAllowed(to, allowedRecipients);
  await transaction.run((context) =>
    queueNotification(saving, context, {
      eventType: EVENT,
      recipientEmail: to,
      role: ROLE,
      templateKey: EVENT,
      data: {},
      purpose: NOTIFICATION_RULES[EVENT].to[ROLE],
    }),
  );
}
