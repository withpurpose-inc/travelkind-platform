// The form a placement is described by (docs/03 §4).
import { currentForm, entryOf, type Answers, type Form } from "../content";

export const placementForm = (): Form => currentForm("placement");

// The Host's own question for applicants, where the placement asks one.
export function applicantQuestionOf(answers: Answers): string | undefined {
  const question = entryOf(answers, "applicant_question");
  return typeof question === "string" ? question : undefined;
}
