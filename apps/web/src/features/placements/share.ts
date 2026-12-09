// What a published placement says of itself where it is shared: its title and a
// short description, from public answers only, which are all the page is given.
import type { Answers } from "@travelkind/core";
import { textOf } from "@/features/organisation/answer-text";
import { placementsCopy } from "./copy";
import { titleOf } from "./names";
import { OVERVIEW_FIELDS } from "./overview";

// What a link preview shows of a description before cutting it.
export const SHARED_LENGTH = 160;

export function shareOf(answers: Answers): { title: string; description: string } {
  const summary = textOf(answers[OVERVIEW_FIELDS.summary]) ?? placementsCopy.public.shared;
  const description =
    summary.length <= SHARED_LENGTH ? summary : `${summary.slice(0, SHARED_LENGTH - 1).trimEnd()}…`;
  return { title: titleOf(answers), description };
}
