// What every form saved a section at a time shares: reading what was sent, and
// saying what came of it. Which record it saves is the caller's.
import "server-only";
import { joinEntries, type RecordSaveResult, type RecordSubmission } from "@travelkind/core";
import { refresh } from "next/cache";
import { notFound } from "next/navigation";
import { FORM_CONTROL, type SectionFormState } from "@/features/forms/state";
import { textOf } from "./form-text";

const CONTROLS: ReadonlyArray<string> = Object.values(FORM_CONTROL);

// Every entry that is text: a form can hold files too, which are no answer. A
// name sent more than once, as ticked choices are, is one entry.
function entriesOf(form: FormData): Record<string, string> {
  const entries: Record<string, string> = {};
  if (!(form instanceof FormData)) return entries;
  for (const [name, value] of form.entries()) {
    if (typeof value !== "string" || CONTROLS.includes(name)) continue;
    entries[name] = Object.hasOwn(entries, name) ? joinEntries([entries[name], value]) : value;
  }
  return entries;
}

// A version sent with the form, or nothing when it is missing or no number.
const versionOf = (form: FormData, name: string): number | undefined => {
  const text = textOf(form, name);
  return /^\d+$/.test(text) ? Number(text) : undefined;
};

// The version of the record a form was drawn from, if it names one.
export const recordVersionOf = (form: FormData) => versionOf(form, FORM_CONTROL.recordVersion);

// Which record a form was drawn from. One that names no version was shown of none
// that exists.
export const shownBy = (id: string, form: FormData) => ({
  id,
  recordVersion: recordVersionOf(form) ?? 0,
});

export const sectionSent = (form: FormData): RecordSubmission => ({
  // A form that names no version is of none that exists.
  version: versionOf(form, FORM_CONTROL.formVersion) ?? 0,
  sections: [textOf(form, FORM_CONTROL.section)],
  entries: entriesOf(form),
  recordVersion: recordVersionOf(form),
});

type Outcome =
  | Readonly<{ outcome: "saved" | "denied" | "locked" }>
  | Exclude<RecordSaveResult, { outcome: "saved" }>;

export function sectionAnswer(result: Outcome, { entries }: RecordSubmission): SectionFormState {
  if (result.outcome === "denied") notFound();
  if (result.outcome === "refused") {
    const problems = Object.fromEntries(result.findings.map(({ key, problem }) => [key, problem]));
    return { problems, entries };
  }
  // Not shown afresh: that would take away the form and what is typed in it.
  if (result.outcome === "locked") return { stale: "locked", entries };
  refresh();
  if (result.outcome === "saved") return { saved: true };
  return { stale: result.outcome, entries };
}
