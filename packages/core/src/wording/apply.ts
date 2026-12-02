// A form as Hosts see it: its default wording, with the overrides on top.
import type { Form, Wording } from "../content";
import type { WordingOverride } from "./model";

const keyOf = (target: string, targetKey: string) => `${target}:${targetKey}`;

// A piece left out keeps the default, and an override naming nothing is ignored.
const worded = (wording: Wording, override?: WordingOverride): Wording => ({
  label: override?.label ?? wording.label,
  prompt: override?.prompt ?? wording.prompt,
  guidance: override?.guidance ?? wording.guidance,
});

export function withWording(form: Form, overrides: ReadonlyArray<WordingOverride>): Form {
  const byTarget = new Map(overrides.map((one) => [keyOf(one.target, one.targetKey), one]));
  const found = (target: string, key: string) => byTarget.get(keyOf(target, key));
  return {
    ...form,
    sections: form.sections.map((section) => ({
      ...section,
      wording: worded(section.wording, found("section", section.key)),
      fields: section.fields.map((field) => ({
        ...field,
        wording: worded(field.wording, found("field", field.key)),
      })),
    })),
  };
}
