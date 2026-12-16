// The name a placement's organisation goes by, when it has given one.
import type { Organisation } from "../organisation";

export function hostNameOf(organisation: Organisation | undefined): string | undefined {
  const name = organisation?.details.organisation_name;
  return typeof name === "string" ? name : undefined;
}
