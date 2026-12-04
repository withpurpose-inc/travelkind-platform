// The look of every email. Mail programs read no style sheet of the app's, so the
// values are written here: each colour is one of the app's design tokens, named
// after it, and a test holds the two the same (apps/web/src/ui/tokens.css).

export const BRAND = {
  "brand-ink": "#263d47",
  "brand-body": "#5e5e5e",
  "brand-surface": "#f7fafa",
  "brand-border": "#d8e2e3",
  "brand-white": "#ffffff",
  "brand-orange": "#ffbb83",
  "brand-purple-700": "#766484",
} as const;

// Montserrat where the reader's computer has it: none is fetched, so that no
// server is told the message was opened.
export const SANS = "Montserrat, 'Helvetica Neue', Arial, sans-serif";
export const WORDMARK = "'Bebas Neue', 'Arial Narrow', Arial, sans-serif";
