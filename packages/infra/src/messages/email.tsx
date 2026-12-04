// How every email looks: the editable words, then what the message carries. All
// of it is written out as text, never as markup (docs/02, ADR-06).
import { Action, Code, Layout, TEXT } from "./parts";

type Props = Readonly<{
  subject: string;
  // Paragraphs apart by a blank line.
  body: string;
  code?: string;
  // An address in the app.
  link?: string;
}>;

// A marked placeholder: TravelKind writes the words.
const OPEN_LINK = "[Open TravelKind]";

const lines = (paragraph: string) =>
  paragraph.split("\n").flatMap((line, at) => (at === 0 ? [line] : [<br key={at} />, line]));

const paragraphs = (body: string) =>
  body
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

export const Email = ({ subject, body, code, link }: Props) => (
  <Layout title={subject}>
    {paragraphs(body).map((paragraph, at) => (
      <p key={at} style={TEXT}>
        {lines(paragraph)}
      </p>
    ))}
    {code && <Code code={code} />}
    {link && <Action href={link} label={OPEN_LINK} />}
  </Layout>
);
