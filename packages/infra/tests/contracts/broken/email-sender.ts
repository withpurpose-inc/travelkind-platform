// Email senders broken in one way each, to prove the contract notices.
import type { EmailMessage, EmailSender } from "@travelkind/core";
import { createFakeEmailSender } from "../../../src/adapters/email/fake";
import type { Create } from "../contract";
import type { Delivered, EmailSubject } from "../email-sender";

type Break = (message: EmailMessage) => Delivered;

const faithful: Break = (message) => ({ ...message, to: [message.to] });

// A sender that records what `deliver` makes of each message.
function broken(deliver: Break, answer?: EmailSender["send"]): Create<EmailSubject> {
  return async () => {
    const fake = createFakeEmailSender();
    const sent: Delivered[] = [];
    const sender: EmailSender = {
      send: async (message) => {
        sent.push(deliver(message));
        return (answer ?? fake.send)(message);
      },
    };
    return { subject: { sender, delivered: async () => sent } };
  };
}

const swapsBodies: Break = (message) => ({
  ...faithful(message),
  text: message.html,
  html: message.text,
});

// Reads further recipients out of the subject, as a raw mail header would.
const trustsSubject: Break = (message) => {
  const added = [...message.subject.matchAll(/^Bcc: (.+)$/gm)].map((match) => match[1]);
  return { ...message, to: [message.to, ...added] };
};

export const BROKEN_EMAIL_SENDERS = {
  "delivers the message to its one recipient, unchanged": broken(swapsBodies),
  "answers with its provider and a new ID for each message": broken(faithful, async () => ({
    provider: "broken",
    messageId: "always the same",
  })),
  // Takes anything.
  "refuses a recipient that is not one address, and sends nothing": broken(faithful, async () => ({
    provider: "broken",
    messageId: "accepted",
  })),
  "keeps a line break in the subject from adding a recipient": broken(trustsSubject),
};
