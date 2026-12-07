// How far a section of a form is filled in (docs/03 §4).
import { entryOf, type Answers } from "./answers";
import { FIELD_TYPE_RULES } from "./field-types";
import type { Form, Section } from "./form";

export const SECTION_STATES = ["not_started", "in_progress", "complete"] as const;

export type SectionState = (typeof SECTION_STATES)[number];

// Not started when nothing in it is answered. Complete when every answer that
// signing needs is there and each answer is a good one. Otherwise in progress.
export function sectionState({ fields }: Section, answers: Answers): SectionState {
  const given = fields.flatMap(({ key, type }) => {
    const answer = entryOf(answers, key);
    return answer === undefined ? [] : [{ key, problem: FIELD_TYPE_RULES[type].problem(answer) }];
  });
  if (given.length === 0) return "not_started";
  const lacking = fields.some(
    ({ key, requiredFor }) => requiredFor === "signing" && entryOf(answers, key) === undefined,
  );
  return lacking || given.some(({ problem }) => problem) ? "in_progress" : "complete";
}

// How many of the sections that signing needs something of are complete. A
// section it needs nothing of is left out: it need never be filled in.
export function signingProgress(
  { sections }: Form,
  answers: Answers,
): Readonly<{ done: number; total: number }> {
  const needed = sections.filter(({ fields }) =>
    fields.some(({ requiredFor }) => requiredFor === "signing"),
  );
  const done = needed.filter((section) => sectionState(section, answers) === "complete");
  return { done: done.length, total: needed.length };
}
