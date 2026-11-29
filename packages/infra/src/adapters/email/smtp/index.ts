// Plain SMTP, for the mail catcher on developer machines and any provider that
// offers it (ADR-06).
import type { EmailSender } from "@travelkind/core";
import { createTransport } from "nodemailer";
import { assertRecipient } from "../recipient";

const PROVIDER = "smtp";
// The port on which a server expects TLS from the first byte.
const IMPLICIT_TLS_PORT = 465;
// How long the server may stay silent at any step. Well under the time the
// email.send job is given (infra/src/jobs/queues.ts).
const SILENCE_LIMIT_MS = 20_000;

export type SmtpSettings = Readonly<{
  from: string;
  host: string;
  port: number;
  // Refuses to send over a connection that is not encrypted.
  requireTls: boolean;
  credentials?: Readonly<{ user: string; password: string }>;
  silenceLimitMs?: number;
}>;

export function createSmtpEmailSender(settings: SmtpSettings): EmailSender {
  const { from, host, port, requireTls, credentials } = settings;
  const limit = settings.silenceLimitMs ?? SILENCE_LIMIT_MS;
  const transport = createTransport({
    host,
    port,
    secure: port === IMPLICIT_TLS_PORT,
    requireTLS: requireTls,
    auth: credentials && { user: credentials.user, pass: credentials.password },
    dnsTimeout: limit,
    connectionTimeout: limit,
    greetingTimeout: limit,
    socketTimeout: limit,
  });
  return {
    async send({ to, subject, text, html }) {
      assertRecipient(to);
      const { messageId } = await transport.sendMail({
        from,
        // As an address on its own, so that it is not read as a list.
        to: { name: "", address: to },
        subject,
        text,
        html,
      });
      return { provider: PROVIDER, messageId };
    },
  };
}
