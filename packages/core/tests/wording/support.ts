// What the tests of the wording share: the form, the targets and a set-up.
import { currentForm, manageWording, type WordingOverride, type WordingTarget } from "../../src";
import { inMemory } from "../organisation/memory";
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
  const memory = inMemory();
  const kept = wordingMemory(...held);
  return { ...memory, ...kept, ...manageWording({ ...memory, wording: kept.wording }) };
}
