// Whether a form is filled in well enough for a stage (docs/03 §4).
import { entryOf, type Answers, type Finding } from "./answers";
import type { Stage } from "./definition";
import { FIELD_TYPE_RULES } from "./field-types";
import { fieldsOf, type Form } from "./form";

// Each field required for the stage that has no answer, and each answer to a
// current field that its type refuses. With none, the form is complete for it.
export function findingsFor(form: Form, answers: Answers, stage: Stage): Finding[] {
  return fieldsOf(form).flatMap(({ key, type, requiredFor, options }): Finding[] => {
    const answer = entryOf(answers, key);
    if (answer === undefined) {
      return requiredFor === stage ? [{ key, problem: "required" }] : [];
    }
    const problem = FIELD_TYPE_RULES[type].problem(answer, options);
    return problem ? [{ key, problem }] : [];
  });
}
