// Answers to questions that the form no longer asks, with the words of the last
// version that did (docs/03 §4).
import {
  entryOf,
  fieldsOf,
  type Answer,
  type Answers,
  type Choice,
  type FieldType,
  type Form,
} from "../content";

export type RetiredAnswer = Readonly<{
  key: string;
  type: FieldType;
  // The label the question last had, or its key where no version is known.
  label: string;
  answer: Answer;
  // What the question offered, for an answer that was a choice.
  options?: ReadonlyArray<Choice>;
}>;

export function retiredAnswers(
  answers: Answers,
  current: Form,
  published: ReadonlyArray<Form>,
): ReadonlyArray<RetiredAnswer> {
  const asked = new Set(fieldsOf(current).map(({ key }) => key));
  const latestFirst = [...published].sort((one, two) => two.version - one.version);
  return Object.keys(answers)
    .filter((key) => !asked.has(key))
    .flatMap((key) => {
      const answer = entryOf(answers, key);
      const field = latestFirst.flatMap(fieldsOf).find((one) => one.key === key);
      return answer === undefined || !field
        ? []
        : [{ key, type: field.type, label: field.wording.label, answer, options: field.options }];
    });
}
