// What a test needs to submit a form: every answer it requires for the stage,
// as its field takes it. A choice is its first option, and the rest words made up
// from the field's key.
import type { Form, Stage } from "../packages/core/src";

export const requiredAnswers = (
  form: Form,
  stage: Stage = "placement_submission",
): Readonly<Record<string, string>> =>
  Object.fromEntries(
    form.sections
      .flatMap(({ fields }) => fields)
      .filter(({ requiredFor }) => requiredFor === stage)
      .map(({ key, options }) => [key, options?.[0].key ?? `Made-up ${key}`]),
  );
