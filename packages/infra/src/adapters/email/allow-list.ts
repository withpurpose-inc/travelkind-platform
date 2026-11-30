// Stops people being emailed from anywhere but production, whichever provider
// sends (ADR-06).
import { RecipientNotAllowedError, type EmailSender } from "@travelkind/core";
import { assertRecipient } from "./recipient";

// An entry is one address, or "@domain" for every address at that domain itself.
const matches = (address: string, entry: string) =>
  entry.startsWith("@") ? address.slice(address.lastIndexOf("@")) === entry : address === entry;

// Fails for an address that no entry of the list lets through.
export function assertAllowed(to: string, allowed: ReadonlyArray<string>): void {
  const address = to.toLowerCase();
  const listed = allowed.some((entry) => matches(address, entry.toLowerCase()));
  if (!listed) throw new RecipientNotAllowedError();
}

export function sendOnlyTo(sender: EmailSender, allowed: ReadonlyArray<string>): EmailSender {
  return {
    async send(message) {
      // Refused for what it is, before asking whether it may be emailed.
      assertRecipient(message.to);
      assertAllowed(message.to, allowed);
      return sender.send(message);
    },
  };
}
