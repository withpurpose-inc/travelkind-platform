// Stops people being emailed from anywhere but production, whichever provider
// sends (ADR-06).
import { RecipientNotAllowedError, type EmailSender } from "@travelkind/core";
import { assertRecipient } from "./recipient";

// An entry is one address, or "@domain" for every address at that domain itself.
const matches = (address: string, entry: string) =>
  entry.startsWith("@") ? address.slice(address.lastIndexOf("@")) === entry : address === entry;

export function sendOnlyTo(sender: EmailSender, allowed: ReadonlyArray<string>): EmailSender {
  const entries = allowed.map((entry) => entry.toLowerCase());
  return {
    async send(message) {
      // Refused for what it is, before asking whether it may be emailed.
      assertRecipient(message.to);
      const address = message.to.toLowerCase();
      if (!entries.some((entry) => matches(address, entry))) throw new RecipientNotAllowedError();
      return sender.send(message);
    },
  };
}
