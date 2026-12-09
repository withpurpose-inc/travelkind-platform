// What of a filled form is shown, in the form's order: for anyone, the public
// fields that are answered, so that a page can't leak a field by drawing it.
import { entryOf, type Answers } from "./answers";
import type { Answer } from "./field-types";
import type { Field, Form, Section } from "./form";

export type ShownSection = Readonly<{
  key: string;
  wording: Section["wording"];
  fields: ReadonlyArray<Readonly<{ field: Field; answer: Answer }>>;
}>;

const answered = (
  form: Form,
  answers: Answers,
  shows: (field: Field) => boolean,
): ReadonlyArray<ShownSection> =>
  form.sections
    .map(({ key, wording, fields }) => ({
      key,
      wording,
      fields: fields.flatMap((field) => {
        const answer = shows(field) ? entryOf(answers, field.key) : undefined;
        return answer === undefined ? [] : [{ field, answer }];
      }),
    }))
    .filter(({ fields }) => fields.length > 0);

export const publicSections = (form: Form, answers: Answers) =>
  answered(form, answers, ({ visibility }) => visibility === "public");

// Only the answers to public fields: what may leave core for a page anyone reads.
export const publicAnswers = (form: Form, answers: Answers): Answers =>
  Object.fromEntries(
    publicSections(form, answers).flatMap(({ fields }) =>
      fields.map(({ field, answer }) => [field.key, answer]),
    ),
  );

// Everything answered, for those who review: what a visitor sees and what they
// do not.
export const answeredSections = (form: Form, answers: Answers) =>
  answered(form, answers, () => true);
