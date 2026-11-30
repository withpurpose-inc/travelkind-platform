// Sending to the mail catcher compose.yaml starts. Each user of it sends from an
// address of its own, and sees and removes only that address's mail.
import { randomBytes } from "node:crypto";
import { CATCHER as ADDRESS, mailMatching } from "../../../../../tools/mail-catcher";
import { createSmtpEmailSender } from "../../../src/adapters/email/smtp";
import type { Delivered } from "../../contracts/email-sender";

export const CATCHER = { ...ADDRESS, requireTls: false } as const;

// Mail ends its lines with CR LF, and may add one at the end.
const asWritten = (body: string) => body.replaceAll("\r\n", "\n").replace(/\n$/, "");

export function mailbox() {
  const from = `tk-test-${randomBytes(6).toString("hex")}@example.test`;
  const { caught, remove } = mailMatching(`from:"${from}"`);
  return {
    from,
    sender: createSmtpEmailSender({ ...CATCHER, from }),
    caught,
    delivered: async (): Promise<Delivered[]> =>
      (await caught()).map(({ To, Cc, Bcc, Subject, Text, HTML }) => ({
        to: [...(To ?? []), ...(Cc ?? []), ...(Bcc ?? [])].map(({ Address }) => Address),
        subject: Subject,
        text: asWritten(Text),
        html: asWritten(HTML),
      })),
    empty: remove,
  };
}
