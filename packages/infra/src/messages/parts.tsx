// The pieces an email is made of. Laid out with tables and styles on each
// element, which is what mail programs keep.
import type { CSSProperties, ReactNode } from "react";
import { BRAND, SANS, WORDMARK } from "./theme";

const ink = BRAND["brand-ink"];

const PAGE: CSSProperties = {
  margin: 0,
  padding: "32px 12px",
  backgroundColor: BRAND["brand-surface"],
  fontFamily: SANS,
};
const COLUMN: CSSProperties = { maxWidth: 520, margin: "0 auto" };
const CARD: CSSProperties = {
  backgroundColor: BRAND["brand-white"],
  border: `1px solid ${BRAND["brand-border"]}`,
  borderTop: `4px solid ${BRAND["brand-orange"]}`,
  borderRadius: 8,
  padding: "32px 28px",
};
const NAME: CSSProperties = {
  fontFamily: WORDMARK,
  fontSize: 30,
  lineHeight: 1,
  letterSpacing: "0.02em",
  color: ink,
  textAlign: "left",
  paddingBottom: 20,
};

// A table that only lays its content out, and is read as nothing but that.
function Frame({ children, style }: Readonly<{ children: ReactNode; style?: CSSProperties }>) {
  return (
    <table role="presentation" width="100%" cellPadding={0} cellSpacing={0} style={style}>
      <tbody>
        <tr>
          <td>{children}</td>
        </tr>
      </tbody>
    </table>
  );
}

// The page, the name above, and the card that holds the message.
export function Layout({ title, children }: Readonly<{ title: string; children: ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        {/* One set of colours: a mail program's own dark ones would spoil them. */}
        <meta name="color-scheme" content="light" />
        <title>{title}</title>
      </head>
      <body style={PAGE}>
        <Frame style={COLUMN}>
          <div style={NAME}>
            <b>TRAVEL</b>
            <span style={{ fontWeight: 300 }}>KIND</span>
          </div>
          <div style={CARD}>{children}</div>
        </Frame>
      </body>
    </html>
  );
}

export const TEXT: CSSProperties = {
  margin: "0 0 16px",
  fontSize: 15,
  lineHeight: 1.65,
  color: BRAND["brand-body"],
};

const QUOTE: CSSProperties = {
  margin: "0 0 16px",
  padding: "14px 16px 0",
  borderLeft: `4px solid ${BRAND["brand-border"]}`,
  backgroundColor: BRAND["brand-surface"],
};

// What another person wrote, set apart from the app's own words.
export const Quote = ({ children }: Readonly<{ children: ReactNode }>) => (
  <Frame style={QUOTE}>{children}</Frame>
);

// The room after each digit, and so before the first as well, to keep them in the
// middle. More would not fit the narrowest screen.
const DIGIT_SPACING = "0.2em";
const CODE: CSSProperties = {
  margin: "24px 0 0",
  padding: "18px 12px",
  backgroundColor: BRAND["brand-surface"],
  border: `1px solid ${BRAND["brand-border"]}`,
  borderRadius: 6,
  color: ink,
  fontSize: 34,
  fontWeight: 700,
  letterSpacing: DIGIT_SPACING,
  textIndent: DIGIT_SPACING,
  textAlign: "center",
};

export const Code = ({ code }: Readonly<{ code: string }>) => <p style={CODE}>{code}</p>;

const BUTTON: CSSProperties = {
  display: "inline-block",
  padding: "14px 24px",
  backgroundColor: BRAND["brand-orange"],
  borderRadius: 4,
  color: ink,
  fontSize: 14,
  fontWeight: 600,
  textDecoration: "none",
};
const ADDRESS: CSSProperties = {
  margin: "16px 0 0",
  fontSize: 12,
  lineHeight: 1.6,
  wordBreak: "break-all",
  color: BRAND["brand-body"],
};

// The button, then the address itself, so that where it leads can be read before
// it is followed. The plain text has no use for the button, and is told to leave
// it out by the renderer's own mark.
export function Action({ href, label }: Readonly<{ href: string; label: string }>) {
  return (
    <div style={{ marginTop: 24 }}>
      <a data-skip-in-text="true" href={href} style={BUTTON}>
        {label}
      </a>
      <p style={ADDRESS}>
        <a href={href} style={{ color: BRAND["brand-purple-700"] }}>
          {href}
        </a>
      </p>
    </div>
  );
}
