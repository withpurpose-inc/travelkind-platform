// The answers saved for a record, by field key.
import type { Answer, Problem } from "./field-types";

export type Answers = Readonly<Record<string, Answer>>;

// What stands in the way of a field's answer.
export type Finding = Readonly<{ key: string; problem: Problem | "required" }>;

// Only an answer saved under the key itself: every object has some names already.
export const entryOf = <Value>(entries: Readonly<Record<string, Value>>, key: string) =>
  Object.hasOwn(entries, key) ? entries[key] : undefined;
