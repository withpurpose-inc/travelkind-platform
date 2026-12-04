// The words of a message: its template's editable content, rendered with React
// Email into the HTML and the plain text that are sent (docs/05).
import { render } from "@react-email/render";
import {
  carriedBy,
  emailBlockKeys,
  type ContentRepository,
  type Notification,
  type RenderMessage,
  type Transaction,
} from "@travelkind/core";
import { Email } from "./email";
import { NOT_IN_TEXT } from "./parts";

type Dependencies = Readonly<{
  transaction: Transaction;
  content: Pick<ContentRepository, "find">;
}>;

const WEB_PROTOCOLS = ["http:", "https:"];
// The address is written out below the button, so the text needs it only once.
const AS_TEXT = {
  plainText: true,
  htmlToTextOptions: { selectors: [{ selector: `a.${NOT_IN_TEXT}`, format: "skip" }] },
} as const;

const isWebAddress = (text: string) =>
  URL.canParse(text) && WEB_PROTOCOLS.includes(new URL(text).protocol);

// What the template carries, taken from the notification's data. A message
// without it would be no use to the person, so it is not sent.
function carried({ templateKey, data }: Notification) {
  const name = carriedBy(templateKey);
  if (!name) return {};
  const value = data[name];
  if (!value || (name === "link" && !isWebAddress(value))) {
    throw new Error(`The message "${templateKey}" has no ${name} to carry`);
  }
  return { [name]: value };
}

export function createMessageRenderer({ transaction, content }: Dependencies): RenderMessage {
  const wordsOf = (templateKey: string) =>
    transaction.run(async (context) => {
      const keys = emailBlockKeys(templateKey);
      const subject = await content.find(context, keys.subject);
      const body = await content.find(context, keys.body);
      // On one line, as a subject must be.
      const line = subject?.body.replace(/\s+/g, " ").trim();
      if (!line || !body) throw new Error(`There is no wording for the message "${templateKey}"`);
      return { subject: line, body: body.body };
    });

  return async (notification) => {
    const words = await wordsOf(notification.templateKey);
    const email = <Email {...words} {...carried(notification)} />;
    return {
      subject: words.subject,
      html: await render(email),
      text: await render(email, AS_TEXT),
    };
  };
}
