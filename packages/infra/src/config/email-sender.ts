// The email adapter the settings ask for (ADR-06).
import type { EmailSender } from "@travelkind/core";
import { createFakeEmailSender } from "../adapters/email/fake";
import { createSmtpEmailSender } from "../adapters/email/smtp";
import { FAKE } from "../adapters/fake-provider";
import type { EmailConfig } from "./email";

export function createEmailSender(config: EmailConfig): EmailSender {
  return config.provider === FAKE ? createFakeEmailSender() : createSmtpEmailSender(config);
}
