// What of a filled form anyone may see: the public fields that are answered, in
// the form's order, so that a page can't leak a field by drawing it.
import { entryOf, type Answers } from "./answers";
import type { Answer } from "./field-types";
import type { Field, Form, Section } from "./form";

export type ShownSection = Readonly<{
  key: string;
  wording: Section["wording"];
  fields: ReadonlyArray<Readonly<{ field: Field; answer: Answer }>>;
}>;

export const publicSections = (form: Form, answers: Answers): ReadonlyArray<ShownSection> =>
  form.sections
    .map(({ key, wording, fields }) => ({
      key,
      wording,
      fields: fields.flatMap((field) => {
        if (field.visibility !== "public") return [];
        const answer = entryOf(answers, field.key);
        return answer === undefined ? [] : [{ field, answer }];
      }),
    }))
    .filter(({ fields }) => fields.length > 0);
