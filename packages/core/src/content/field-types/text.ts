// Fields a person types into.
import type { FieldTypeRules, Problem } from "./rules";

const SHORT_TEXT_LENGTH = 200;
const LONG_TEXT_LENGTH = 4000;

// Control characters other than tabs and line breaks, and halves of a character:
// the database can't keep some of them, and none can be read.
const UNREADABLE = /(?![\t\n])\p{Cc}|\p{Surrogate}/u;

type Check = (text: string) => Problem | undefined;

export const textRules = (maxLength: number, check?: Check): FieldTypeRules => ({
  maxLength,
  // Browsers send a line break as two characters, and count it as one.
  read: (entry) => entry?.replace(/\r\n?/g, "\n").trim() || undefined,
  problem(answer) {
    if (typeof answer !== "string") return "wrong_kind";
    if (UNREADABLE.test(answer)) return "unreadable_characters";
    if (answer.length > maxLength) return "too_long";
    return check?.(answer);
  },
});

export const shortText = textRules(SHORT_TEXT_LENGTH, (text) =>
  text.includes("\n") ? "not_one_line" : undefined,
);

export const longText = textRules(LONG_TEXT_LENGTH);
