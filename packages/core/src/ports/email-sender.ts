// Sending email through whichever provider is configured (ADR-06).

export type EmailMessage = Readonly<{
  to: string;
  subject: string;
  text: string;
  html: string;
}>;

// What the provider answered, kept with the notification (docs/05).
type EmailReceipt = Readonly<{ provider: string; messageId: string }>;

export interface EmailSender {
  // Hands one message to the provider, for the one address in `to`: anything
  // else there is refused. Rejects if the message was not accepted, so that the
  // caller can try again.
  send(message: EmailMessage): Promise<EmailReceipt>;
}
