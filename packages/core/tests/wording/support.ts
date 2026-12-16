// What the tests of the wording share: the form, the targets and a set-up.
import {
  currentForm,
  manageWording,
  shownForms,
  type Term,
  type WordingOverride,
  type WordingTarget,
} from "../../src";
import { inMemory } from "../organisation/memory";
import { termsMemory } from "../taxonomy/memory";
import { wordingMemory } from "./memory";

export const FORM = currentForm("organisation_details");
export const [SECTION] = FORM.sections;
export const FIELD = SECTION.fields[0];
export const GUIDED = FORM.sections
  .flatMap(({ fields }) => fields)
  .find((one) => one.wording.guidance);

export const section: WordingTarget = {
  formKey: "organisation_details",
  target: "section",
  targetKey: SECTION.key,
};
export const field: WordingTarget = { ...section, target: "field", targetKey: FIELD.key };

export const override = (target: WordingTarget, changes: Partial<WordingOverride> = {}) => ({
  ...target,
  id: "w0",
  version: 1,
  ...changes,
});

export function setUp(...held: WordingOverride[]) {
  return setUpWith(held, []);
}

// The wording and the terms kept, and the form as people are shown it.
export function setUpWith(held: WordingOverride[], terms: Term[]) {
  const memory = inMemory();
  const kept = wordingMemory(...held);
  const termsKept = termsMemory(...terms);
  const { form } = shownForms({
    transaction: memory.transaction,
    wording: kept.wording,
    terms: termsKept.terms,
  });
  return { ...memory, ...kept, form, ...manageWording({ ...memory, wording: kept.wording }) };
}
