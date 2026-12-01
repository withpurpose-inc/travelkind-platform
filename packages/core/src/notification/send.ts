// Sending a queued message. A job can run more than once, so this reads what has
// already been done (ADR-08).
import { RecipientNotAllowedError, type EmailMessage, type EmailSender } from "../ports";
import { scrubText } from "../privacy";
import type { Notification } from "./model";
import { recordDelivery, type Records } from "./record";
import { isAwaitingDelivery } from "./state";

// The words of a message.
export type RenderMessage = (notification: Notification) => Promise<Omit<EmailMessage, "to">>;

export type Sending = Records & Readonly<{ sender: EmailSender; render: RenderMessage }>;

// `unsaved` is what the message needs that is not saved with it.
export async function sendNotification(
  sending: Sending,
  id: string,
  unsaved: Notification["data"] = {},
): Promise<void> {
  const { transaction, notifications, sender, render } = sending;
  const found = await transaction.run((context) => notifications.find(context, id));
  // A message already sent, or given up, is never sent again.
  if (!found || !isAwaitingDelivery(found.status)) return;
  // No transaction is held while the provider answers.
  let receipt;
  try {
    const complete = { ...found, data: { ...found.data, ...unsaved } };
    receipt = await sender.send({ ...(await render(complete)), to: found.recipientEmail });
  } catch (error) {
    if (error instanceof RecipientNotAllowedError) {
      await recordDelivery(sending, id, { status: "suppressed" });
      return;
    }
    // A mail server's refusal may name who the message was for.
    const reason = scrubText(error instanceof Error ? error.message : String(error));
    await recordDelivery(sending, id, { status: "queued", error: reason });
    // So that the job is tried again.
    throw error;
  }
  await recordDelivery(sending, id, { status: "sent", ...receipt });
}
