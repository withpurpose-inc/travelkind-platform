// The mail catcher compose.yaml starts. Each user of it sends from an address of
// its own, and sees and removes only that address's mail.
import { randomBytes } from "node:crypto";
import { createSmtpEmailSender } from "../../../src/adapters/email/smtp";
import type { Delivered } from "../../contracts/email-sender";

// Only the catcher's own variables move these tests: never the app's mail
// settings, which may name a provider that delivers. The two ports are the ones
// compose.yaml reads.
const { MAILPIT_HOST = "localhost" } = process.env;
const { MAILPIT_SMTP_PORT = "1025", MAILPIT_WEB_PORT = "8025" } = process.env;
const API = `http://${MAILPIT_HOST}:${MAILPIT_WEB_PORT}`;

export const CATCHER = {
  host: MAILPIT_HOST,
  port: Number(MAILPIT_SMTP_PORT),
  requireTls: false,
} as const;

type Address = Readonly<{ Address: string }>;
type Caught = Readonly<{
  MessageID: string;
  To: Address[] | null;
  Cc: Address[] | null;
  Bcc: Address[] | null;
  Subject: string;
  Text: string;
  HTML: string;
}>;

async function api<Answer>(path: string, request?: RequestInit): Promise<Answer> {
  const response = await fetch(`${API}/api/v1/${path}`, request);
  if (!response.ok) throw new Error(`The mail catcher answered ${response.status} to ${path}`);
  return (request ? response.text() : response.json()) as Promise<Answer>;
}

// Mail ends its lines with CR LF, and may add one at the end.
const asWritten = (body: string) => body.replaceAll("\r\n", "\n").replace(/\n$/, "");

export function mailbox() {
  const from = `tk-test-${randomBytes(6).toString("hex")}@example.test`;
  const ids = async () => {
    const query = encodeURIComponent(`from:"${from}"`);
    const found = await api<{ messages: { ID: string }[] }>(`search?query=${query}`);
    return found.messages.map(({ ID }) => ID);
  };
  const caught = async () => Promise.all((await ids()).map((id) => api<Caught>(`message/${id}`)));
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
    empty: async () => {
      const IDs = await ids();
      // Without IDs the catcher removes everything.
      if (IDs.length === 0) return;
      await api("messages", { method: "DELETE", body: JSON.stringify({ IDs }) });
    },
  };
}
