// Sending a message that signs someone in, with what only its job holds.
import { RecipientNotAllowedError, type EmailSender, type JobData } from "../ports";
import { sendNotification, type Sending } from "./send";

const WITHHELD =
  "The provider did not accept the message. Its answer is not kept, because it may " +
  "repeat what the message signs in with";

// A provider's refusal may quote the message, so nothing it says goes further.
const withholding = (sender: EmailSender): EmailSender => ({
  async send(message) {
    try {
      return await sender.send(message);
    } catch (error) {
      if (error instanceof RecipientNotAllowedError) throw error;
      throw new Error(WITHHELD);
    }
  },
});

// Says whether the message was still of use. One whose time has passed, or can't
// be told, is left unsent.
export async function sendSignInMessage(
  sending: Sending,
  { notificationId, secret, validUntil }: JobData["email.auth"],
  now = new Date(),
): Promise<boolean> {
  const inTime = now.getTime() < Date.parse(validUntil);
  if (!inTime) return false;
  const guarded = { ...sending, sender: withholding(sending.sender) };
  await sendNotification(guarded, notificationId, secret);
  return true;
}
