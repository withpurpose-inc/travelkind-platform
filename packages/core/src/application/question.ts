// The Host's own question for applicants (docs/03 §4): the placement holds the
// question, and the application the answer to it.
import { entryOf, type Form } from "../content";
import { applicantQuestionOf, type PlacementRepository } from "../placement";
import type { TransactionContext } from "../ports";
import type { Application } from "./model";

// The application form's field for the answer.
const ANSWER = "placement_answer";

// The application form as one placement asks it: the Host's question in place of
// the field's own words, and no such field where the Host asks none.
export function applicationFormFor(form: Form, question: string | undefined): Form {
  return {
    ...form,
    sections: form.sections.map((section) => ({
      ...section,
      fields: section.fields.flatMap((field) => {
        if (field.key !== ANSWER) return [field];
        if (question === undefined) return [];
        return [{ ...field, wording: { ...field.wording, label: question, prompt: undefined } }];
      }),
    })),
  };
}

// The question of the version of the placement the application's answers were
// written against.
export async function questionAnswered(
  placements: Pick<PlacementRepository, "findSubmission">,
  context: TransactionContext,
  { placementSubmissionId }: Application,
): Promise<string | undefined> {
  const submission = await placements.findSubmission(context, placementSubmissionId);
  return submission && applicantQuestionOf(submission.answers);
}

// Whether there is an answer to a question other than the one now asked, which
// must not be sent unnoticed.
export const answersAnotherQuestion = (
  { answers }: Application,
  answered: string | undefined,
  asked: string | undefined,
): boolean => entryOf(answers, ANSWER) !== undefined && asked !== undefined && answered !== asked;
