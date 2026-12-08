// What a type of form field says about its answers (docs/03 §4). The web app
// gives each of these types its input and the way its answer is shown.
export const FIELD_TYPES = [
  "short_text",
  "long_text",
  "email_address",
  "web_address",
  "tick_box",
  "choice",
  "multi_choice",
] as const;

export type FieldType = (typeof FIELD_TYPES)[number];

// What is saved for a field. A field left blank has no answer. Several choices
// are saved as their keys.
export type Answer = string | boolean | ReadonlyArray<string>;

// One of the answers a choice field offers. Its key is what is saved, and is
// never used again: a choice no longer offered is kept, marked retired, so that
// answers already given can still be shown.
export type Choice = Readonly<{ key: string; label: string; retired?: boolean }>;

export type Problem =
  | "wrong_kind"
  | "too_long"
  | "not_one_line"
  | "unreadable_characters"
  | "not_an_email_address"
  | "not_a_web_address"
  | "not_a_choice";

export type FieldTypeRules = Readonly<{
  // The most characters an answer may have, where it is typed.
  maxLength?: number;
  // The answer an entry sent by a form stands for, or nothing when it is blank.
  // A form sends nothing for a box that is not ticked.
  read: (entry: string | undefined) => Answer | undefined;
  // What is wrong with an answer, sent now or saved before, if anything. A
  // choice is judged by what the field offers.
  problem: (answer: Answer, choices?: ReadonlyArray<Choice>) => Problem | undefined;
}>;
