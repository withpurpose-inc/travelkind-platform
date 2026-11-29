// The email adapter the settings ask for, kept to the allowed recipients where
// there is a list (ADR-06).
import type { EmailSender } from "@travelkind/core";
import { sendOnlyTo } from "../adapters/email/allow-list";
import { createFakeEmailSender } from "../adapters/email/fake";
import { createSmtpEmailSender } from "../adapters/email/smtp";
import { FAKE } from "../adapters/fake-provider";
import type { EmailConfig } from "./email";

export function createEmailSender(config: EmailConfig): EmailSender {
  if (config.provider === FAKE) return createFakeEmailSender();
  const sender = createSmtpEmailSender(config);
  return config.allowedRecipients ? sendOnlyTo(sender, config.allowedRecipients) : sender;
}
