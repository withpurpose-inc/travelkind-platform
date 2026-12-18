// What an application is called on the pages of those who read it.
import { applicantNameOf, applicationReference, type Application } from "@travelkind/core";
import { applicationsCopy } from "./copy";

export const nameOf = ({ answers }: Application) =>
  applicantNameOf(answers) ?? applicationsCopy.unnamed;

export const referenceFor = ({ number }: Application) => applicationReference(number);
