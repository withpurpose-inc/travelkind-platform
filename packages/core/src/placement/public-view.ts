// What anyone may be shown of a published placement: its address, the approved
// answers to public fields, and the organisation's name. Nothing else of the
// record leaves, whether it is read by its address or found by a search.
import { publicAnswers, type Answers, type Form } from "../content";
import type { Organisation } from "../organisation";
import type { PublishedPlacement } from "./repository";

export type ListedPlacement = Readonly<{
  number: number;
  slug: string;
  answers: Answers;
  publishedAt?: Date;
  // The organisation's name, when it has one.
  host?: string;
}>;

// The form is what says which answers are public. Nothing where the placement
// has no address, which a published one always has.
export function publicView(
  form: Form,
  { placement, submission }: PublishedPlacement,
  organisation: Organisation | undefined,
): ListedPlacement | undefined {
  const { slug } = placement;
  if (!slug) return undefined;
  const name = organisation?.details.organisation_name;
  return {
    number: placement.number,
    slug,
    answers: publicAnswers(form, submission.answers),
    publishedAt: submission.decidedAt,
    host: typeof name === "string" ? name : undefined,
  };
}
