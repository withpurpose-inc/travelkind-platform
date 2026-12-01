// How every email looks: the editable words, then what the message carries. All
// of it is written out as text, never as markup (docs/02, ADR-06).

type Props = Readonly<{
  subject: string;
  // Paragraphs apart by a blank line.
  body: string;
  code?: string;
  // An address in the app, shown as it is so that no wording is invented for it.
  link?: string;
}>;

const PAGE = { fontFamily: "sans-serif", lineHeight: 1.5 } as const;
const CODE = { fontSize: "2em", letterSpacing: "0.2em" } as const;

const lines = (paragraph: string) =>
  paragraph.split("\n").flatMap((line, at) => (at === 0 ? [line] : [<br key={at} />, line]));

const paragraphs = (body: string) =>
  body
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

export const Email = ({ subject, body, code, link }: Props) => (
  <html lang="en">
    <head>
      <meta charSet="utf-8" />
      <title>{subject}</title>
    </head>
    <body style={PAGE}>
      {paragraphs(body).map((paragraph, at) => (
        <p key={at}>{lines(paragraph)}</p>
      ))}
      {code && <p style={CODE}>{code}</p>}
      {link && (
        <p>
          <a href={link}>{link}</a>
        </p>
      )}
    </body>
  </html>
);
