// The jobs that deliver notifications (ADR-08, docs/05).
import {
  failNotification,
  sendNotification,
  type EmailSender,
  type JobHandlers,
  type NotificationRepository,
  type RenderMessage,
  type Transaction,
} from "@travelkind/core";

type Dependencies = Readonly<{
  transaction: Transaction;
  notifications: Pick<NotificationRepository<string>, "find" | "record">;
  sender: EmailSender;
  render: RenderMessage;
  // Told of a message that could not be delivered.
  report: (error: Error) => void;
}>;

export const notificationHandlers = ({
  report,
  ...sending
}: Dependencies): Pick<JobHandlers, "email.send" | "email.failed"> => ({
  "email.send": ({ data }) => sendNotification(sending, data.notificationId),
  "email.failed": async ({ data }) => {
    const marked = await failNotification(sending, data.notificationId);
    if (marked) report(new Error(`Notification ${data.notificationId} could not be delivered`));
  },
});
