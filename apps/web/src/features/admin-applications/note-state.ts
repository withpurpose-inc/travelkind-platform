// What the support note's form is told after it was sent, and what it is sent to.
import type { Problem } from "@travelkind/core";

export type NoteState = Readonly<{
  saved?: boolean;
  // What is wrong with the note.
  problem?: Problem | "required";
  // What was typed, to be shown again.
  typed?: string;
}>;

export const NOT_NOTED: NoteState = {};

export type NoteAction = (before: NoteState, form: FormData) => Promise<NoteState>;
