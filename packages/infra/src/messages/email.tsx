// How every email looks: the editable words, what was written to the person,
// then what the message carries. All of it is written out as text, never as
// markup (docs/02, ADR-06).
import type { NotificationDetails } from "@travelkind/core";
import { Action, Code, Layout, Quote, TEXT } from "./parts";

type Props = Readonly<{
  subject: string;
  // Paragraphs apart by a blank line.
  body: string;
  code?: string;
  // An address in the app.
  link?: string;
}> &
  NotificationDetails;

// Marked placeholders: TravelKind writes the words.
const OPEN_LINK = "[Open TravelKind]";
const REFERENCE = "[Reference]";

const lines = (paragraph: string) =>
  paragraph.split("\n").flatMap((line, at) => (at === 0 ? [line] : [<br key={at} />, line]));

const paragraphs = (body: string) =>
  body
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

const written = (text: string) =>
  paragraphs(text).map((paragraph, at) => (
    <p key={at} style={TEXT}>
      {lines(paragraph)}
    </p>
  ));

export const Email = ({ subject, body, message, reference, code, link }: Props) => (
  <Layout title={subject}>
    {written(body)}
    {message && <Quote>{written(message)}</Quote>}
    {reference && (
      <p style={TEXT}>
        {REFERENCE}: {reference}
      </p>
    )}
    {code && <Code code={code} />}
    {link && <Action href={link} label={OPEN_LINK} />}
  </Layout>
);
