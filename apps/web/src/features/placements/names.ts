// What a placement is called on a Host's pages.
import { referenceOf, type Answers, type Placement } from "@travelkind/core";
import { placementsCopy } from "./copy";

export const titleOf = (answers: Answers) =>
  typeof answers.title === "string" ? answers.title : placementsCopy.untitled;

export const headingOf = ({ number, answers }: Placement) =>
  `${referenceOf(number)} · ${titleOf(answers)}`;
