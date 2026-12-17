// What a form is told after one of its sections was sent, and how it names what
// it sends along with the answers.
import type { Problem } from "@travelkind/core";

export type SectionFormState = Readonly<{
  saved?: boolean;
  // What is wrong, by the key of the field.
  problems?: Readonly<Record<string, Problem | "required">>;
  // The form or the record changed while it was being filled in. It is shown
  // afresh with what was typed, unless it can no longer be changed at all: then
  // the form is left as it is, so that nothing typed is lost unseen.
  stale?: "stale" | "other_version" | "locked";
  // Why the form's own record took none of it, in words.
  refusal?: string;
  // What was typed, by the key of the field, to be shown again.
  entries?: Readonly<Record<string, string>>;
}>;

export const NOTHING_SAVED: SectionFormState = {};

// What a section is sent to.
export type SectionAction = (before: SectionFormState, form: FormData) => Promise<SectionFormState>;

// Sent with each section. Field keys never begin with it.
export const FORM_CONTROL = {
  section: "tk.section",
  formVersion: "tk.form_version",
  recordVersion: "tk.record_version",
  // What the page showed beside the fields that the answer depends on.
  asked: "tk.asked",
  // Which of a form's buttons sent it, where it has more than one.
  next: "tk.next",
} as const;

// What `next` holds, for a form with a button that saves and one that goes on.
export const SENT_BY = { save: "save", onward: "onward" } as const;

// What a record's send button is told when it was refused, and what it is sent to.
export type SubmitState<Problem extends string> = Readonly<{ problem?: Problem }>;

export type SubmitAction<Problem extends string> = (
  before: SubmitState<Problem>,
  form: FormData,
) => Promise<SubmitState<Problem>>;
