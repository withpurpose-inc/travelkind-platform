// An in-memory email sender, for tests and for machines that send no mail.
import { randomUUID } from "node:crypto";
import type { EmailMessage, EmailSender } from "@travelkind/core";
import { FAKE } from "../../fake-provider";
import { assertRecipient } from "../recipient";

type FakeEmailSender = EmailSender & Readonly<{ sent: ReadonlyArray<EmailMessage> }>;

export function createFakeEmailSender(): FakeEmailSender {
  const sent: EmailMessage[] = [];
  return {
    sent,
    async send(message) {
      assertRecipient(message.to);
      sent.push({ ...message });
      return { provider: FAKE, messageId: randomUUID() };
    },
  };
}
