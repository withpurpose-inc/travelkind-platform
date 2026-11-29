// Sending email through whichever provider is configured (ADR-06).

export type EmailMessage = Readonly<{
  to: string;
  subject: string;
  text: string;
  html: string;
}>;

// What the provider answered, kept with the notification (docs/05).
type EmailReceipt = Readonly<{ provider: string; messageId: string }>;

// The recipient may not be emailed from here, so trying again would not help.
export class RecipientNotAllowedError extends Error {
  constructor() {
    super("The recipient is not on the list of allowed recipients");
    this.name = "RecipientNotAllowedError";
  }
}

export interface EmailSender {
  // Hands one message to the provider, for the one address in `to`: anything
  // else there is refused. Rejects if the message was not accepted, so that the
  // caller can try again, and with RecipientNotAllowedError where trying again
  // would not help.
  send(message: EmailMessage): Promise<EmailReceipt>;
}
