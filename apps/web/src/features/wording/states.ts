// What a wording form is told after it has been sent, and how it names what it
// sends along with the words.
import type { WordingPart, WordingProblem } from "@travelkind/core";

export type WordingState = Readonly<{
  error?: WordingProblem | "stale" | "gone";
  // Which piece the problem is with, where it is with one.
  part?: WordingPart;
  done?: "saved" | "reset" | "unchanged";
  // What was typed, to be shown again.
  typed?: Readonly<Partial<Record<WordingPart, string>>>;
}>;

export const NOTHING_SENT: WordingState = {};

export type WordingAction = (before: WordingState, form: FormData) => Promise<WordingState>;

// Sent with each form. A piece of wording is never named like these.
export const WORDING_CONTROL = {
  target: "tk.target",
  key: "tk.key",
  version: "tk.version",
  intent: "tk.intent",
} as const;

// What the button that sent a form asks for.
export const WORDING_INTENT = { save: "save", reset: "reset" } as const;
