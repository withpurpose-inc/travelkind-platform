// What a form sent by a browser changes in the saved answers (docs/03 §4). A
// save covers whole sections.
import { entryOf, type Answers, type Finding } from "./answers";
import { FIELD_TYPE_RULES } from "./field-types";
import type { Stage } from "./definition";
import type { Form } from "./form";

export type Submission = Readonly<{
  // The version of the form that was filled in.
  version: number;
  // The sections to save.
  sections: ReadonlyArray<string>;
  // What the browser sent, by name. Only the saved sections' fields are read.
  entries: Readonly<Record<string, string>>;
}>;

export type SaveResult =
  | Readonly<{ outcome: "saved"; answers: Answers }>
  // The form has changed since: show the current one with what was typed.
  | Readonly<{ outcome: "other_version" }>
  | Readonly<{ outcome: "refused"; findings: ReadonlyArray<Finding> }>;

export type FilledForm = Readonly<{
  // The answers as they are saved.
  answers: Answers;
  // The stage the record has passed, whose answers may no longer be emptied: an
  // active organisation keeps what signing requires.
  holds?: Stage;
}>;

export function saveSections(form: Form, saved: FilledForm, sent: Submission): SaveResult {
  if (sent.version !== form.version) return { outcome: "other_version" };
  // Answers to fields no longer asked are among these, and stay.
  const answers = new Map(Object.entries(saved.answers));
  const findings: Finding[] = [];
  const saving = form.sections.filter(({ key }) => sent.sections.includes(key));
  for (const { key, type, requiredFor, options } of saving.flatMap(({ fields }) => fields)) {
    const rules = FIELD_TYPE_RULES[type];
    const answer = rules.read(entryOf(sent.entries, key));
    if (answer === undefined) {
      if (saved.holds && requiredFor === saved.holds && answers.has(key)) {
        findings.push({ key, problem: "required" });
      }
      answers.delete(key);
      continue;
    }
    const problem = rules.problem(answer, options);
    if (problem) findings.push({ key, problem });
    answers.set(key, answer);
  }
  if (findings.length > 0) return { outcome: "refused", findings };
  return { outcome: "saved", answers: Object.fromEntries(answers) };
}

// A form sent for a record that has a version of its own.
export type RecordSubmission = Submission &
  Readonly<{
    // The version of the record that was filled in: none before the first save.
    recordVersion?: number;
  }>;

export type RecordSaveResult = SaveResult | Readonly<{ outcome: "stale" }>;

// As `saveSections`, and refused when the record has changed since it was shown.
export function saveRecordSections(
  form: Form,
  record: FilledForm & Readonly<{ version?: number }>,
  sent: RecordSubmission,
): RecordSaveResult {
  const result = saveSections(form, record, sent);
  // A newer form explains more than a newer record does.
  if (result.outcome === "other_version") return result;
  return record.version === sent.recordVersion ? result : { outcome: "stale" };
}
