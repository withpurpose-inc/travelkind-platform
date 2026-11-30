// The mail catcher compose.yaml starts, as tests read it. Only the catcher's own
// variables move it: never the app's mail settings, which may name a provider
// that delivers. The two ports are the ones compose.yaml reads.
const { MAILPIT_HOST = "localhost" } = process.env;
const { MAILPIT_SMTP_PORT = "1025", MAILPIT_WEB_PORT = "8025" } = process.env;
const API = `http://${MAILPIT_HOST}:${MAILPIT_WEB_PORT}`;

export const CATCHER = { host: MAILPIT_HOST, port: Number(MAILPIT_SMTP_PORT) } as const;

type Address = Readonly<{ Address: string }>;
export type CaughtMail = Readonly<{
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

// The mail a search such as `to:"someone@example.test"` finds, and its removal.
export function mailMatching(search: string) {
  const ids = async () => {
    const query = encodeURIComponent(search);
    const found = await api<{ messages: { ID: string }[] }>(`search?query=${query}`);
    return found.messages.map(({ ID }) => ID);
  };
  return {
    caught: async () => Promise.all((await ids()).map((id) => api<CaughtMail>(`message/${id}`))),
    remove: async () => {
      const IDs = await ids();
      // Without IDs the catcher removes everything.
      if (IDs.length === 0) return;
      await api("messages", { method: "DELETE", body: JSON.stringify({ IDs }) });
    },
  };
}
