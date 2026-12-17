// What a list of applications calls a Volunteer: the name they gave on the form,
// which the form's definition keeps.
import { entryOf, type Answers } from "../content";

export function applicantNameOf(answers: Answers): string | undefined {
  const name = entryOf(answers, "name");
  return typeof name === "string" ? name : undefined;
}
