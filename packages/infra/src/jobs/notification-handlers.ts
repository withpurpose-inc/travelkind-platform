// The jobs that deliver notifications (ADR-08, docs/05).
import {
  failNotification,
  sendNotification,
  sendSignInMessage,
  type EmailSender,
  type JobHandlers,
  type NotificationRepository,
  type RenderMessage,
  type Transaction,
} from "@travelkind/core";
import { reportUndelivered } from "./undelivered";

type Dependencies = Readonly<{
  transaction: Transaction;
  notifications: Pick<NotificationRepository<string>, "find" | "record">;
  sender: EmailSender;
  render: RenderMessage;
  // Told of a message that could not be delivered.
  report: (error: Error) => void;
}>;

export function notificationHandlers({
  report,
  ...sending
}: Dependencies): Pick<JobHandlers, "email.send" | "email.failed" | "email.auth"> {
  const giveUp = async (id: string) => {
    if (await failNotification(sending, id)) reportUndelivered(report, id);
  };
  return {
    "email.send": ({ data }) => sendNotification(sending, data.notificationId),
    "email.failed": ({ data }) => giveUp(data.notificationId),
    // Its queue has no dead letter queue, which would keep the code: the last
    // attempt gives the message up itself.
    "email.auth": async ({ data, lastAttempt }) => {
      const inTime = await sendSignInMessage(sending, data).catch(async (error: Error) => {
        if (lastAttempt) await giveUp(data.notificationId);
        throw error;
      });
      if (!inTime) await giveUp(data.notificationId);
    },
  };
}
