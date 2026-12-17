// What a candidate is called on a Host's pages.
import { applicantNameOf, applicationReference, type Application } from "@travelkind/core";
import { candidatesCopy } from "./copy";

export const nameOf = ({ answers }: Application) =>
  applicantNameOf(answers) ?? candidatesCopy.unnamed;

export const referenceFor = ({ number }: Application) => applicationReference(number);
