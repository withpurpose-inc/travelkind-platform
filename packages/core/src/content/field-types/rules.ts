// What a type of form field says about its answers (docs/03 §4). The web app
// gives each of these types its input and the way its answer is shown.
export const FIELD_TYPES = [
  "short_text",
  "long_text",
  "email_address",
  "web_address",
  "tick_box",
] as const;

export type FieldType = (typeof FIELD_TYPES)[number];

// What is saved for a field. A field left blank has no answer.
export type Answer = string | boolean;

export type Problem =
  | "wrong_kind"
  | "too_long"
  | "not_one_line"
  | "unreadable_characters"
  | "not_an_email_address"
  | "not_a_web_address";

export type FieldTypeRules = Readonly<{
  // The most characters an answer may have, where it is typed.
  maxLength?: number;
  // The answer an entry sent by a form stands for, or nothing when it is blank.
  // A form sends nothing for a box that is not ticked.
  read: (entry: string | undefined) => Answer | undefined;
  // What is wrong with an answer, sent now or saved before, if anything.
  problem: (answer: Answer) => Problem | undefined;
}>;
